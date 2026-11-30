package com.nailong.mentalhealth.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.nailong.mentalhealth.common.JsonUtil;
import com.nailong.mentalhealth.common.PageResult;
import com.nailong.mentalhealth.common.Query;
import com.nailong.mentalhealth.common.Times;
import com.nailong.mentalhealth.common.UserContext;
import com.nailong.mentalhealth.entity.EmotionDiary;
import com.nailong.mentalhealth.entity.User;
import com.nailong.mentalhealth.mapper.EmotionDiaryMapper;
import com.nailong.mentalhealth.mapper.UserMapper;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
public class DiaryService {

    private final EmotionDiaryMapper diaryMapper;
    private final UserMapper userMapper;
    private final JsonUtil jsonUtil;

    public DiaryService(EmotionDiaryMapper diaryMapper, UserMapper userMapper, JsonUtil jsonUtil) {
        this.diaryMapper = diaryMapper;
        this.userMapper = userMapper;
        this.jsonUtil = jsonUtil;
    }

    public PageResult<Map<String, Object>> page(Query query) {
        LambdaQueryWrapper<EmotionDiary> wrapper = new LambdaQueryWrapper<>();
        if (query.intVal("userId") != null) {
            wrapper.eq(EmotionDiary::getUserId, query.intVal("userId"));
        }
        if (query.str("startDate") != null) {
            wrapper.ge(EmotionDiary::getDiaryDate, query.str("startDate"));
        }
        if (query.str("endDate") != null) {
            wrapper.le(EmotionDiary::getDiaryDate, query.str("endDate"));
        }
        if (query.str("dominantEmotion") != null) {
            wrapper.eq(EmotionDiary::getDominantEmotion, query.str("dominantEmotion"));
        }
        // riskLevel 藏在 JSON 里，用 MySQL 的 JSON 函数下推到 SQL，
        // 否则只能先查全表再在内存里筛，分页总数会算错
        Integer riskLevel = query.intVal("riskLevel");
        if (riskLevel != null) {
            wrapper.apply("CAST(JSON_UNQUOTE(JSON_EXTRACT(ai_emotion_analysis, '$.riskLevel')) AS UNSIGNED) = {0}",
                    riskLevel);
        }
        wrapper.orderByDesc(EmotionDiary::getDiaryDate).orderByDesc(EmotionDiary::getId);

        IPage<EmotionDiary> page = diaryMapper.selectPage(new Page<>(query.currentPage(), query.size()), wrapper);
        Map<Long, User> users = userMap(page.getRecords().stream().map(EmotionDiary::getUserId).toList());

        List<Map<String, Object>> records = page.getRecords().stream()
                .map(d -> diaryVO(d, users.get(d.getUserId())))
                .collect(Collectors.toList());
        return PageResult.of(page, records);
    }

    /** 用户端「我的情绪日记」：只能看自己的记录 */
    public PageResult<Map<String, Object>> myPage(Long userId, Query query) {
        LambdaQueryWrapper<EmotionDiary> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(EmotionDiary::getUserId, userId);
        if (query.str("startDate") != null) {
            wrapper.ge(EmotionDiary::getDiaryDate, query.str("startDate"));
        }
        if (query.str("endDate") != null) {
            wrapper.le(EmotionDiary::getDiaryDate, query.str("endDate"));
        }
        wrapper.orderByDesc(EmotionDiary::getDiaryDate).orderByDesc(EmotionDiary::getId);

        IPage<EmotionDiary> page = diaryMapper.selectPage(new Page<>(query.currentPage(), query.size()), wrapper);
        User user = userMapper.selectById(userId);
        List<Map<String, Object>> records = page.getRecords().stream()
                .map(d -> diaryVO(d, user))
                .collect(Collectors.toList());
        return PageResult.of(page, records);
    }

    /**
     * 情绪识别页「记录本次情绪」调用。同一天重复提交直接覆盖当天记录，
     * 方便演示打卡。
     */
    public Map<String, Object> save(Map<String, Object> body) {
        Long userId = UserContext.require();
        LocalDate diaryDate = parseDate(body.get("diaryDate"));
        Object analysis = body.get("aiEmotionAnalysis");

        EmotionDiary existing = diaryMapper.selectOne(new LambdaQueryWrapper<EmotionDiary>()
                .eq(EmotionDiary::getUserId, userId)
                .eq(EmotionDiary::getDiaryDate, diaryDate)
                .last("LIMIT 1"));

        EmotionDiary diary = existing == null ? new EmotionDiary() : existing;
        diary.setUserId(userId);
        diary.setDiaryDate(diaryDate);
        diary.setMoodScore(clamp(intVal(body.get("moodScore"), 5), 1, 10));
        diary.setDominantEmotion(str(body.get("dominantEmotion"), "平静"));
        diary.setEmotionTriggers(str(body.get("emotionTriggers"), "日常记录"));
        diary.setDiaryContent(str(body.get("diaryContent"), "今天没有写正文，只记录了心情。"));
        diary.setSleepQuality(clamp(intVal(body.get("sleepQuality"), 3), 1, 5));
        diary.setStressLevel(clamp(intVal(body.get("stressLevel"), 2), 1, 5));
        diary.setAiEmotionAnalysis(jsonUtil.stringify(analysis));
        diary.setAiAnalysisUpdatedAt(analysis == null ? null : Times.now());

        if (existing == null) {
            diaryMapper.insert(diary);
        } else {
            diaryMapper.updateById(diary);
        }

        User user = userMapper.selectById(userId);
        return diaryVO(diaryMapper.selectById(diary.getId()), user);
    }

    private Map<String, Object> diaryVO(EmotionDiary d, User user) {
        Map<String, Object> vo = new LinkedHashMap<>();
        vo.put("id", d.getId());
        vo.put("userId", d.getUserId());
        vo.put("diaryDate", d.getDiaryDate());
        vo.put("moodScore", d.getMoodScore());
        vo.put("dominantEmotion", d.getDominantEmotion());
        vo.put("emotionTriggers", d.getEmotionTriggers());
        vo.put("diaryContent", d.getDiaryContent());
        vo.put("sleepQuality", d.getSleepQuality());
        vo.put("stressLevel", d.getStressLevel());
        vo.put("aiEmotionAnalysis", jsonUtil.parse(d.getAiEmotionAnalysis()));
        vo.put("aiAnalysisUpdatedAt", d.getAiAnalysisUpdatedAt());
        vo.put("createdAt", d.getCreatedAt());
        vo.put("updatedAt", d.getUpdatedAt());
        vo.put("userNickname", user == null ? null : user.getNickname());
        vo.put("userAvatar", user == null ? null : user.getAvatar());
        return vo;
    }

    private Map<Long, User> userMap(List<Long> ids) {
        List<Long> distinct = ids.stream().filter(Objects::nonNull).distinct().toList();
        if (distinct.isEmpty()) {
            return Map.of();
        }
        return userMapper.selectBatchIds(distinct).stream()
                .collect(Collectors.toMap(User::getId, u -> u));
    }

    private static LocalDate parseDate(Object value) {
        if (value == null || String.valueOf(value).isBlank()) {
            return LocalDate.now();
        }
        try {
            return LocalDate.parse(String.valueOf(value).trim());
        } catch (Exception e) {
            return LocalDate.now();
        }
    }

    private static String str(Object value, String def) {
        if (value == null) {
            return def;
        }
        String s = String.valueOf(value).trim();
        return s.isEmpty() ? def : s;
    }

    private static int intVal(Object value, int def) {
        if (value == null || String.valueOf(value).isBlank()) {
            return def;
        }
        try {
            return (int) Double.parseDouble(String.valueOf(value).trim());
        } catch (NumberFormatException e) {
            return def;
        }
    }

    private static int clamp(int v, int min, int max) {
        return Math.max(min, Math.min(max, v));
    }
}
