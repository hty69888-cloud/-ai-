package com.nailong.mentalhealth.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.nailong.mentalhealth.common.JsonUtil;
import com.nailong.mentalhealth.entity.ConsultationSession;
import com.nailong.mentalhealth.entity.EmotionDiary;
import com.nailong.mentalhealth.entity.KnowledgeArticle;
import com.nailong.mentalhealth.entity.User;
import com.nailong.mentalhealth.mapper.ConsultationSessionMapper;
import com.nailong.mentalhealth.mapper.EmotionDiaryMapper;
import com.nailong.mentalhealth.mapper.KnowledgeArticleMapper;
import com.nailong.mentalhealth.mapper.UserMapper;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class DashboardService {

    private final UserMapper userMapper;
    private final KnowledgeArticleMapper articleMapper;
    private final ConsultationSessionMapper sessionMapper;
    private final EmotionDiaryMapper diaryMapper;
    private final ConsultService consultService;
    private final JsonUtil jsonUtil;

    public DashboardService(UserMapper userMapper,
                            KnowledgeArticleMapper articleMapper,
                            ConsultationSessionMapper sessionMapper,
                            EmotionDiaryMapper diaryMapper,
                            ConsultService consultService,
                            JsonUtil jsonUtil) {
        this.userMapper = userMapper;
        this.articleMapper = articleMapper;
        this.sessionMapper = sessionMapper;
        this.diaryMapper = diaryMapper;
        this.consultService = consultService;
        this.jsonUtil = jsonUtil;
    }

    public Map<String, Object> overview() {
        // 只统计正常状态的普通用户，待审核 / 已禁用的不算进活跃用户
        long userCount = userMapper.selectCount(new LambdaQueryWrapper<User>()
                .eq(User::getUserType, 1)
                .eq(User::getStatus, 1));
        long articleCount = articleMapper.selectCount(null);
        long sessionCount = sessionMapper.selectCount(null);

        // 日记的正文很长，看板只需要统计用的几列
        List<EmotionDiary> diaries = diaryMapper.selectList(new LambdaQueryWrapper<EmotionDiary>()
                .select(EmotionDiary::getId, EmotionDiary::getUserId, EmotionDiary::getDiaryDate,
                        EmotionDiary::getMoodScore, EmotionDiary::getDominantEmotion,
                        EmotionDiary::getAiEmotionAnalysis)
                .orderByAsc(EmotionDiary::getDiaryDate));

        // 情绪趋势：按日期聚合平均分，取有记录的最近 8 天
        Map<LocalDate, int[]> trend = new LinkedHashMap<>();
        for (EmotionDiary d : diaries) {
            int[] item = trend.computeIfAbsent(d.getDiaryDate(), k -> new int[2]);
            item[0] += d.getMoodScore() == null ? 0 : d.getMoodScore();
            item[1] += 1;
        }
        List<Map<String, Object>> moodTrend = new ArrayList<>();
        List<LocalDate> dates = new ArrayList<>(trend.keySet());
        for (LocalDate date : dates.subList(Math.max(0, dates.size() - 8), dates.size())) {
            int[] item = trend.get(date);
            Map<String, Object> point = new LinkedHashMap<>();
            point.put("date", date);
            point.put("score", Math.round(item[0] * 10.0 / item[1]) / 10.0);
            point.put("count", item[1]);
            moodTrend.add(point);
        }

        // 情绪分布
        Map<String, Integer> emotionCount = new LinkedHashMap<>();
        for (EmotionDiary d : diaries) {
            String name = d.getDominantEmotion() == null ? "未知" : d.getDominantEmotion();
            emotionCount.merge(name, 1, Integer::sum);
        }
        List<Map<String, Object>> emotionDistribution = emotionCount.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .map(e -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("name", e.getKey());
                    item.put("count", e.getValue());
                    return item;
                })
                .collect(Collectors.toList());

        // 风险分布：0 稳定 / 1 关注 / 2 需疏导 / 3 高风险
        int[] riskDistribution = new int[4];
        int highRiskCount = 0;
        for (EmotionDiary d : diaries) {
            int level = Math.min(3, Math.max(0, riskLevel(d)));
            riskDistribution[level] += 1;
            if (level >= 2) {
                highRiskCount += 1;
            }
        }

        List<EmotionDiary> highRisk = diaries.stream()
                .filter(d -> riskLevel(d) >= 2)
                .sorted(Comparator.comparing(EmotionDiary::getDiaryDate).reversed())
                .limit(5)
                .toList();

        List<ConsultationSession> recent = sessionMapper.selectList(new LambdaQueryWrapper<ConsultationSession>()
                .orderByDesc(ConsultationSession::getStartedAt)
                .last("LIMIT 5"));
        Map<Long, Integer> messageCounts = consultService.messageCounts(
                recent.stream().map(ConsultationSession::getId).toList());

        Set<Long> userIds = new LinkedHashSet<>();
        highRisk.forEach(d -> userIds.add(d.getUserId()));
        recent.forEach(s -> userIds.add(s.getUserId()));
        Map<Long, User> users = userIds.isEmpty() ? Map.of()
                : userMapper.selectBatchIds(userIds).stream().collect(Collectors.toMap(User::getId, u -> u));

        List<Map<String, Object>> highRiskDiaries = highRisk.stream().map(d -> {
            User user = users.get(d.getUserId());
            Map<String, Object> vo = new LinkedHashMap<>();
            vo.put("id", d.getId());
            vo.put("userId", d.getUserId());
            vo.put("diaryDate", d.getDiaryDate());
            vo.put("moodScore", d.getMoodScore());
            vo.put("dominantEmotion", d.getDominantEmotion());
            vo.put("aiEmotionAnalysis", jsonUtil.parse(d.getAiEmotionAnalysis()));
            vo.put("userNickname", user == null ? null : user.getNickname());
            vo.put("userAvatar", user == null ? null : user.getAvatar());
            return vo;
        }).collect(Collectors.toList());

        List<Map<String, Object>> recentSessions = recent.stream().map(s -> {
            User user = users.get(s.getUserId());
            Map<String, Object> analysis = analysisMap(s.getLastEmotionAnalysis());
            Map<String, Object> vo = new LinkedHashMap<>();
            vo.put("id", s.getId());
            vo.put("sessionTitle", s.getSessionTitle());
            vo.put("startedAt", s.getStartedAt());
            vo.put("messageCount", messageCounts.getOrDefault(s.getId(), 0));
            vo.put("riskLevel", analysis == null ? 0 : number(analysis.get("riskLevel")));
            vo.put("emotionLabel", analysis == null || analysis.get("label") == null
                    ? "平静" : String.valueOf(analysis.get("label")));
            vo.put("userNickname", user == null ? null : user.getNickname());
            vo.put("userAvatar", user == null ? null : user.getAvatar());
            return vo;
        }).collect(Collectors.toList());

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("userCount", userCount);
        stats.put("articleCount", articleCount);
        stats.put("sessionCount", sessionCount);
        stats.put("diaryCount", diaries.size());
        stats.put("highRiskCount", highRiskCount);
        stats.put("avgMoodScore", diaries.isEmpty() ? 0
                : Math.round(diaries.stream()
                        .filter(d -> d.getMoodScore() != null)
                        .mapToInt(EmotionDiary::getMoodScore).average().orElse(0) * 10) / 10.0);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("stats", stats);
        result.put("moodTrend", moodTrend);
        result.put("emotionDistribution", emotionDistribution);
        result.put("riskDistribution", riskDistribution);
        result.put("highRiskDiaries", highRiskDiaries);
        result.put("recentSessions", recentSessions);
        return result;
    }

    private int riskLevel(EmotionDiary diary) {
        Map<String, Object> analysis = analysisMap(diary.getAiEmotionAnalysis());
        return analysis == null ? 0 : number(analysis.get("riskLevel"));
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> analysisMap(String json) {
        Object parsed = jsonUtil.parse(json);
        return parsed instanceof Map ? (Map<String, Object>) parsed : null;
    }

    private static int number(Object value) {
        return value instanceof Number n ? n.intValue() : 0;
    }
}
