package com.nailong.mentalhealth.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.nailong.mentalhealth.common.JsonUtil;
import com.nailong.mentalhealth.entity.ConsultationSession;
import com.nailong.mentalhealth.entity.EmotionDiary;
import com.nailong.mentalhealth.mapper.ConsultationSessionMapper;
import com.nailong.mentalhealth.mapper.EmotionDiaryMapper;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;

/**
 * 用户的「情绪记忆」：把小暖在对话里识别出的情绪、以及用户自己写的情绪日记，
 * 汇总成一份可以直接喂给对话引擎 / 前端展示的状态快照。
 *
 * 只读聚合，不写库。数据来源两处：
 * 1. emotion_diary：用户主动记录的每日心情（有 mood_score 兜底）
 * 2. consultation_session.last_emotion_analysis：每轮对话后落库的情绪分析
 *
 * 之所以把计算放在服务端而不是前端：对话引擎要用它改话术，
 * 前端「奶龙记得」状态条要用它展示，两边必须是同一套口径。
 */
@Service
public class UserStateService {

    /** 状态快照只回看最近 14 天，更早的记录只用来算「多久没来了」 */
    private static final int WINDOW_DAYS = 14;
    private static final int DIARY_LIMIT = 30;
    private static final int SESSION_LIMIT = 20;
    /** 情绪分数低于这个值视为负面 */
    private static final int NEGATIVE_SCORE = 50;

    private final EmotionDiaryMapper diaryMapper;
    private final ConsultationSessionMapper sessionMapper;
    private final JsonUtil jsonUtil;

    public UserStateService(EmotionDiaryMapper diaryMapper,
                            ConsultationSessionMapper sessionMapper,
                            JsonUtil jsonUtil) {
        this.diaryMapper = diaryMapper;
        this.sessionMapper = sessionMapper;
        this.jsonUtil = jsonUtil;
    }

    /** 一条情绪记录，日记和对话都归一成这个形状 */
    private record Mood(LocalDate date,
                        String label,
                        String icon,
                        int score,
                        int riskLevel,
                        boolean negative,
                        String suggestion,
                        List<String> keywords) {
    }

    /**
     * 生成用户情绪状态快照。没有任何记录时也返回完整结构（hasHistory=false），
     * 前端和对话引擎都不用判空。
     */
    public Map<String, Object> snapshot(Long userId) {
        List<Mood> all = new ArrayList<>();
        if (userId != null) {
            all.addAll(diaryMoods(userId));
            all.addAll(sessionMoods(userId));
        }
        all.sort(Comparator.comparing(Mood::date));

        LocalDate today = LocalDate.now();
        LocalDate windowStart = today.minusDays(WINDOW_DAYS - 1L);
        List<Mood> window = all.stream()
                .filter(m -> !m.date().isBefore(windowStart))
                .collect(Collectors.toList());

        Map<String, Object> vo = new LinkedHashMap<>();
        vo.put("hasHistory", !all.isEmpty());
        vo.put("recordCount", all.size());
        vo.put("windowDays", WINDOW_DAYS);
        vo.put("trend", "unknown");
        vo.put("trendText", "还没有足够的记录看趋势");
        vo.put("negativeStreak", 0);
        vo.put("recordCount7d", 0);
        vo.put("avgScore7d", null);
        vo.put("topTriggers", List.of());
        vo.put("riskLevel", 0);
        vo.put("timeline", List.of());
        vo.put("latest", null);
        vo.put("daysAgo", null);
        vo.put("summary", "还没有情绪记录，聊两句奶龙就开始记住你了。");
        if (all.isEmpty()) {
            return vo;
        }

        Mood latest = all.get(all.size() - 1);
        long daysAgo = ChronoUnit.DAYS.between(latest.date(), today);

        Map<String, Object> latestVo = new LinkedHashMap<>();
        latestVo.put("label", latest.label());
        latestVo.put("icon", latest.icon());
        latestVo.put("score", latest.score());
        latestVo.put("riskLevel", latest.riskLevel());
        latestVo.put("date", latest.date().toString());
        latestVo.put("daysAgo", daysAgo);
        latestVo.put("suggestion", latest.suggestion());
        vo.put("latest", latestVo);
        vo.put("daysAgo", daysAgo);

        List<Mood> last7 = all.stream()
                .filter(m -> !m.date().isBefore(today.minusDays(6)))
                .collect(Collectors.toList());
        vo.put("recordCount7d", last7.size());
        vo.put("avgScore7d", last7.isEmpty() ? null : Math.round(last7.stream().mapToInt(Mood::score).average().orElse(0)));

        int streak = negativeStreak(all, today);
        vo.put("negativeStreak", streak);
        // 风险等级只看最近 30 天，避免一年前的一次危机一直挂在头上
        List<Mood> recent = all.stream()
                .filter(m -> !m.date().isBefore(today.minusDays(29)))
                .toList();
        vo.put("riskLevel", recent.stream().skip(Math.max(0, recent.size() - 3L))
                .mapToInt(Mood::riskLevel).max().orElse(0));

        String trend = trendOf(all, today);
        vo.put("trend", trend);
        vo.put("trendText", trendText(trend));

        List<String> triggers = topTriggers(window);
        vo.put("topTriggers", triggers);

        // 前端画情绪曲线用，最多 12 条，按时间正序
        List<Mood> timeline = all.stream().skip(Math.max(0, all.size() - 12L)).toList();
        vo.put("timeline", timeline.stream().map(m -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("date", m.date().toString());
            item.put("label", m.label());
            item.put("score", m.score());
            item.put("riskLevel", m.riskLevel());
            return item;
        }).toList());

        vo.put("summary", summary(latest, daysAgo, vo, triggers));
        return vo;
    }

    /* ---------------- 数据来源 ---------------- */

    private List<Mood> diaryMoods(Long userId) {
        List<EmotionDiary> diaries = diaryMapper.selectList(new LambdaQueryWrapper<EmotionDiary>()
                .eq(EmotionDiary::getUserId, userId)
                .orderByDesc(EmotionDiary::getDiaryDate)
                .last("LIMIT " + DIARY_LIMIT));
        List<Mood> moods = new ArrayList<>();
        for (EmotionDiary diary : diaries) {
            if (diary.getDiaryDate() == null) {
                continue;
            }
            Map<String, Object> analysis = asMap(jsonUtil.parse(diary.getAiEmotionAnalysis()));
            String label = text(analysis.get("label"), diary.getDominantEmotion(), "平静");
            String icon = text(analysis.get("icon"), iconOf(label));
            int score = number(analysis.get("emotionScore"),
                    diary.getMoodScore() == null ? 50 : diary.getMoodScore() * 10);
            int risk = number(analysis.get("riskLevel"), 0);
            boolean negative = bool(analysis.get("isNegative"), score < NEGATIVE_SCORE);
            String suggestion = text(analysis.get("suggestion"), "");
            List<String> keywords = strings(analysis.get("keywords"));
            if (diary.getEmotionTriggers() != null && !diary.getEmotionTriggers().isBlank()) {
                keywords = new ArrayList<>(keywords);
                keywords.add(diary.getEmotionTriggers().trim());
            }
            moods.add(new Mood(diary.getDiaryDate(), label, icon, score, risk,
                    negative || score < NEGATIVE_SCORE, suggestion, keywords));
        }
        return moods;
    }

    private List<Mood> sessionMoods(Long userId) {
        List<ConsultationSession> sessions = sessionMapper.selectList(new LambdaQueryWrapper<ConsultationSession>()
                .eq(ConsultationSession::getUserId, userId)
                .isNotNull(ConsultationSession::getLastEmotionAnalysis)
                .orderByDesc(ConsultationSession::getLastEmotionUpdatedAt)
                .last("LIMIT " + SESSION_LIMIT));
        List<Mood> moods = new ArrayList<>();
        for (ConsultationSession session : sessions) {
            Map<String, Object> analysis = asMap(jsonUtil.parse(session.getLastEmotionAnalysis()));
            if (analysis.isEmpty()) {
                continue;
            }
            String stamp = session.getLastEmotionUpdatedAt() != null
                    ? session.getLastEmotionUpdatedAt()
                    : session.getStartedAt();
            LocalDate date = dateOf(stamp);
            if (date == null) {
                continue;
            }
            String label = text(analysis.get("label"), "平静");
            int score = number(analysis.get("emotionScore"), 50);
            int risk = number(analysis.get("riskLevel"), 0);
            moods.add(new Mood(date, label, text(analysis.get("icon"), iconOf(label)), score, risk,
                    bool(analysis.get("isNegative"), score < NEGATIVE_SCORE) || score < NEGATIVE_SCORE,
                    text(analysis.get("suggestion"), ""), strings(analysis.get("keywords"))));
        }
        return moods;
    }

    /* ---------------- 计算 ---------------- */

    /**
     * 连续低落天数：从今天（或昨天）往前逐日回溯，遇到没记录的日子或非负面的一天就停。
     * 不跳过空白日，否则「三周前低落过一次」会被误报成「连续低落」。
     */
    private int negativeStreak(List<Mood> moods, LocalDate today) {
        Map<LocalDate, Boolean> byDate = new TreeMap<>();
        for (Mood mood : moods) {
            byDate.merge(mood.date(), mood.negative(), (left, right) -> left || right);
        }
        LocalDate day = today;
        if (!byDate.containsKey(day)) {
            day = day.minusDays(1);
        }
        int streak = 0;
        while (byDate.containsKey(day) && Boolean.TRUE.equals(byDate.get(day))) {
            streak++;
            day = day.minusDays(1);
        }
        return streak;
    }

    /** 趋势：拿最近 3 条记录比较首尾分数；间隔超过 30 天就说看不出趋势 */
    private String trendOf(List<Mood> moods, LocalDate today) {
        if (moods.size() < 2) {
            return "unknown";
        }
        List<Mood> sample = moods.subList(Math.max(0, moods.size() - 3), moods.size());
        if (ChronoUnit.DAYS.between(sample.get(0).date(), today) > 30) {
            return "unknown";
        }
        int delta = sample.get(sample.size() - 1).score() - sample.get(0).score();
        if (delta >= 8) {
            return "improving";
        }
        if (delta <= -8) {
            return "worsening";
        }
        return "steady";
    }

    private String trendText(String trend) {
        return switch (trend) {
            case "improving" -> "最近在慢慢变好";
            case "worsening" -> "最近有往下走的趋势";
            case "steady" -> "最近比较平稳";
            default -> "还没形成趋势";
        };
    }

    /** 高频触发词：只看最近窗口内的负面记录，取 top3 */
    private List<String> topTriggers(List<Mood> window) {
        Map<String, Integer> freq = new LinkedHashMap<>();
        for (Mood mood : window) {
            if (!mood.negative()) {
                continue;
            }
            for (String keyword : mood.keywords()) {
                String key = keyword == null ? "" : keyword.trim();
                if (key.isEmpty() || key.length() > 12) {
                    continue;
                }
                freq.merge(key, 1, Integer::sum);
            }
        }
        return freq.entrySet().stream()
                .sorted((a, b) -> b.getValue() - a.getValue())
                .limit(3)
                .map(Map.Entry::getKey)
                .collect(Collectors.toList());
    }

    private String summary(Mood latest, long daysAgo, Map<String, Object> state, List<String> triggers) {
        StringBuilder sb = new StringBuilder();
        if (daysAgo <= 0) {
            sb.append("今天你记录了「").append(latest.label()).append("」");
        } else if (daysAgo <= 7) {
            sb.append(daysAgo).append(" 天前你记录了「").append(latest.label()).append("」");
        } else if (daysAgo <= 30) {
            sb.append("上次记录是 ").append(latest.date()).append(" 的「").append(latest.label()).append("」");
        } else {
            sb.append("上次记录还停在 ").append(latest.date()).append("（").append(daysAgo).append(" 天前）的「")
                    .append(latest.label()).append("」");
        }

        Object count7d = state.get("recordCount7d");
        Object avg = state.get("avgScore7d");
        if (count7d instanceof Number n && n.intValue() > 0 && avg instanceof Number a) {
            sb.append("，最近 7 天记录 ").append(n.intValue()).append(" 次，平均心情 ")
                    .append(a.intValue()).append("/100");
        }
        Object streak = state.get("negativeStreak");
        if (streak instanceof Number n && n.intValue() >= 2) {
            sb.append("，已连续 ").append(n.intValue()).append(" 天情绪偏低");
        }
        if (!triggers.isEmpty()) {
            sb.append("，常提到「").append(String.join("、", triggers)).append("」");
        }
        return sb.append("。").toString();
    }

    /* ---------------- 小工具 ---------------- */

    @SuppressWarnings("unchecked")
    private static Map<String, Object> asMap(Object value) {
        return value instanceof Map<?, ?> map ? (Map<String, Object>) map : Map.of();
    }

    private static int number(Object value, int fallback) {
        if (value instanceof Number n) {
            return n.intValue();
        }
        try {
            return Integer.parseInt(String.valueOf(value).trim());
        } catch (RuntimeException e) {
            return fallback;
        }
    }

    private static boolean bool(Object value, boolean fallback) {
        if (value instanceof Boolean b) {
            return b;
        }
        if (value == null) {
            return fallback;
        }
        return "true".equalsIgnoreCase(String.valueOf(value));
    }

    private static String text(Object value, String fallback) {
        return value == null || String.valueOf(value).isBlank() ? fallback : String.valueOf(value);
    }

    private static String text(Object value, String fallback, String secondFallback) {
        String first = text(value, null);
        if (first != null) {
            return first;
        }
        return text(fallback, secondFallback);
    }

    private static List<String> strings(Object value) {
        if (!(value instanceof List<?> list)) {
            return List.of();
        }
        Set<String> result = new LinkedHashSet<>();
        for (Object item : list) {
            if (item != null && !String.valueOf(item).isBlank()) {
                result.add(String.valueOf(item));
            }
        }
        return List.copyOf(result);
    }

    private static LocalDate dateOf(String stamp) {
        if (stamp == null || stamp.length() < 10) {
            return null;
        }
        try {
            return LocalDate.parse(stamp.substring(0, 10));
        } catch (RuntimeException e) {
            return null;
        }
    }

    private static String iconOf(String label) {
        return switch (Objects.requireNonNullElse(label, "")) {
            case "危机" -> "😔";
            case "焦虑" -> "😟";
            case "悲伤", "低落" -> "😢";
            case "愤怒" -> "😠";
            case "疲惫" -> "😴";
            case "开心" -> "😊";
            default -> "🐲";
        };
    }
}
