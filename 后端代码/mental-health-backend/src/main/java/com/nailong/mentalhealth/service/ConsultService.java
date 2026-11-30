package com.nailong.mentalhealth.service;


import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.nailong.mentalhealth.common.BizException;
import com.nailong.mentalhealth.common.JsonUtil;
import com.nailong.mentalhealth.common.PageResult;
import com.nailong.mentalhealth.common.Query;
import com.nailong.mentalhealth.common.Times;
import com.nailong.mentalhealth.entity.ConsultationMessage;
import com.nailong.mentalhealth.entity.ConsultationSession;
import com.nailong.mentalhealth.entity.User;
import com.nailong.mentalhealth.mapper.ConsultationMessageMapper;
import com.nailong.mentalhealth.mapper.ConsultationSessionMapper;
import com.nailong.mentalhealth.mapper.UserMapper;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
public class ConsultService {

    private final ConsultationSessionMapper sessionMapper;
    private final ConsultationMessageMapper messageMapper;
    private final UserMapper userMapper;
    private final JsonUtil jsonUtil;
    private final ChatEngine chatEngine;
    private final UserStateService userStateService;

    public ConsultService(ConsultationSessionMapper sessionMapper,
                          ConsultationMessageMapper messageMapper,
                          UserMapper userMapper,
                          JsonUtil jsonUtil,
                          ChatEngine chatEngine,
                          UserStateService userStateService) {
        this.sessionMapper = sessionMapper;
        this.messageMapper = messageMapper;
        this.userMapper = userMapper;
        this.jsonUtil = jsonUtil;
        this.chatEngine = chatEngine;
        this.userStateService = userStateService;
    }

    public PageResult<Map<String, Object>> page(Query query) {
        LambdaQueryWrapper<ConsultationSession> wrapper = new LambdaQueryWrapper<>();
        if (query.str("sessionTitle") != null) {
            wrapper.like(ConsultationSession::getSessionTitle, query.str("sessionTitle"));
        }
        if (query.str("startDate") != null) {
            wrapper.ge(ConsultationSession::getStartedAt, query.str("startDate"));
        }
        if (query.str("endDate") != null) {
            wrapper.le(ConsultationSession::getStartedAt, query.str("endDate") + " 23:59:59");
        }
        wrapper.orderByDesc(ConsultationSession::getStartedAt);

        IPage<ConsultationSession> page = sessionMapper.selectPage(new Page<>(query.currentPage(), query.size()), wrapper);
        List<Long> sessionIds = page.getRecords().stream().map(ConsultationSession::getId).toList();
        Map<Long, Integer> counts = messageCounts(sessionIds);
        Map<Long, User> users = userMap(page.getRecords().stream()
                .map(ConsultationSession::getUserId).toList());

        List<Map<String, Object>> records = page.getRecords().stream()
                .map(s -> sessionVO(s, users.get(s.getUserId()), counts.getOrDefault(s.getId(), 0)))
                .collect(Collectors.toList());
        return PageResult.of(page, records);
    }

    public Map<String, Object> detail(Long id) {
        ConsultationSession session = id == null ? null : sessionMapper.selectById(id);
        if (session == null) {
            throw new BizException("会话不存在");
        }
        User user = session.getUserId() == null ? null : userMapper.selectById(session.getUserId());
        List<ConsultationMessage> messages = messageMapper.selectList(
                new LambdaQueryWrapper<ConsultationMessage>()
                        .eq(ConsultationMessage::getSessionId, id)
                        .orderByAsc(ConsultationMessage::getCreatedAt)
                        .orderByAsc(ConsultationMessage::getId));

        Map<String, Object> vo = sessionVO(session, user, messages.size());
        vo.put("messages", messages);
        return vo;
    }

    /* ---------------- 用户端：我的会话 / 对话 ---------------- */

    public PageResult<Map<String, Object>> mySessions(Long userId, Query query) {
        IPage<ConsultationSession> page = sessionMapper.selectPage(
                new Page<>(query.currentPage(), query.size()),
                new LambdaQueryWrapper<ConsultationSession>()
                        .eq(ConsultationSession::getUserId, userId)
                        .orderByDesc(ConsultationSession::getStartedAt));

        Map<Long, Integer> counts = messageCounts(
                page.getRecords().stream().map(ConsultationSession::getId).toList());
        List<Map<String, Object>> records = page.getRecords().stream()
                .map(s -> sessionVO(s, null, counts.getOrDefault(s.getId(), 0)))
                .collect(Collectors.toList());
        return PageResult.of(page, records);
    }

    public Map<String, Object> history(Long userId, Long sessionId) {
        ConsultationSession session = sessionId == null ? null : sessionMapper.selectById(sessionId);
        if (session == null || !userId.equals(session.getUserId())) {
            throw new BizException("会话不存在");
        }
        List<ConsultationMessage> messages = messageMapper.selectList(
                new LambdaQueryWrapper<ConsultationMessage>()
                        .eq(ConsultationMessage::getSessionId, sessionId)
                        .orderByAsc(ConsultationMessage::getCreatedAt)
                        .orderByAsc(ConsultationMessage::getId));
        Map<String, Object> vo = sessionVO(session, null, messages.size());
        vo.put("messages", messages);
        return vo;
    }

    /**
     * 用户当前的「情绪记忆」快照 + 空会话页开场白。
     * 聊天页一进来就调它，让奶龙先说出「我记得你」。
     */
    public Map<String, Object> state(Long userId) {
        Map<String, Object> state = userStateService.snapshot(userId);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("state", state);
        result.put("welcome", chatEngine.welcome(state));
        return result;
    }

    /**
     * 发一条消息并拿到小暖的回复。
     * sessionId 为空（或不属于当前用户）时新建会话，避免越权写入别人的对话。
     *
     * 回复前先取一份用户情绪状态（此刻之前的历史），
     * 让引擎能接着说「上次你…」；新消息入库后状态会在下一次请求里自然更新。
     */
    public Map<String, Object> chat(Long userId, Long sessionId, String content) {
        String text = content == null ? "" : content.trim();
        if (text.isEmpty()) {
            throw new BizException("说点什么再发送吧");
        }
        if (text.length() > 1000) {
            throw new BizException("一次最多发送 1000 个字");
        }

        ConsultationSession session = null;
        if (sessionId != null) {
            session = sessionMapper.selectById(sessionId);
            if (session != null && !userId.equals(session.getUserId())) {
                session = null;
            }
        }
        if (session == null) {
            session = new ConsultationSession();
            session.setUserId(userId);
            session.setSessionTitle("小暖助手 - " + Times.pretty());
            session.setStartedAt(Times.now());
            sessionMapper.insert(session);
        }

        long history = messageMapper.selectCount(new LambdaQueryWrapper<ConsultationMessage>()
                .eq(ConsultationMessage::getSessionId, session.getId()));
        Map<String, Object> state = userStateService.snapshot(userId);
        ChatEngine.Reply reply = chatEngine.respond(text, (int) history + 1, state);

        ConsultationMessage userMessage = new ConsultationMessage();
        userMessage.setSessionId(session.getId());
        userMessage.setSenderType(1);
        userMessage.setMessageType(1);
        userMessage.setContent(text);
        userMessage.setCreatedAt(Times.now());
        messageMapper.insert(userMessage);

        ConsultationMessage aiMessage = new ConsultationMessage();
        aiMessage.setSessionId(session.getId());
        aiMessage.setSenderType(2);
        aiMessage.setMessageType(1);
        aiMessage.setContent(reply.reply());
        aiMessage.setEmotionTag(String.valueOf(reply.analysis().get("label")));
        aiMessage.setAiModel("nailong-local");
        aiMessage.setCreatedAt(Times.now());
        messageMapper.insert(aiMessage);

        session.setLastEmotionAnalysis(jsonUtil.stringify(reply.analysis()));
        session.setLastEmotionUpdatedAt(Times.now());
        sessionMapper.updateById(session);

        Map<String, Object> ai = new LinkedHashMap<>();
        ai.put("id", aiMessage.getId());
        ai.put("content", reply.reply());
        ai.put("createdAt", aiMessage.getCreatedAt());
        ai.put("emotionLabel", reply.analysis().get("label"));
        ai.put("riskLevel", reply.analysis().get("riskLevel"));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("sessionId", session.getId());
        result.put("sessionTitle", session.getSessionTitle());
        result.put("startedAt", session.getStartedAt());
        result.put("reply", ai);
        result.put("analysis", reply.analysis());
        // 前端「奶龙记得」状态条直接吃这份快照，不用再发一次请求
        result.put("state", userStateService.snapshot(userId));
        Map<String, Object> memory = new LinkedHashMap<>();
        memory.put("used", !reply.memoryNotes().isEmpty());
        memory.put("notes", reply.memoryNotes());
        result.put("memory", memory);
        result.put("messageCount", history + 2);
        return result;
    }

    public Map<Long, Integer> messageCounts(List<Long> sessionIds) {
        if (sessionIds.isEmpty()) {
            return Map.of();
        }
        QueryWrapper<ConsultationMessage> wrapper = new QueryWrapper<>();
        wrapper.select("session_id AS sessionId", "COUNT(*) AS cnt")
                .in("session_id", sessionIds)
                .groupBy("session_id");

        Map<Long, Integer> result = new HashMap<>();
        for (Map<String, Object> row : messageMapper.selectMaps(wrapper)) {
            Object sessionId = row.containsKey("sessionId") ? row.get("sessionId") : row.get("SESSIONID");
            Object cnt = row.containsKey("cnt") ? row.get("cnt") : row.get("CNT");
            if (sessionId != null && cnt != null) {
                result.put(((Number) sessionId).longValue(), ((Number) cnt).intValue());
            }
        }
        return result;
    }

    private Map<Long, User> userMap(List<Long> ids) {
        List<Long> distinct = ids.stream().filter(Objects::nonNull).distinct().toList();
        if (distinct.isEmpty()) {
            return Map.of();
        }
        return userMapper.selectBatchIds(distinct).stream()
                .collect(Collectors.toMap(User::getId, u -> u));
    }

    private Map<String, Object> sessionVO(ConsultationSession s, User user, int messageCount) {
        Map<String, Object> vo = new LinkedHashMap<>();
        vo.put("id", s.getId());
        vo.put("userId", s.getUserId());
        vo.put("sessionTitle", s.getSessionTitle());
        vo.put("startedAt", s.getStartedAt());
        vo.put("lastEmotionAnalysis", jsonUtil.parse(s.getLastEmotionAnalysis()));
        vo.put("lastEmotionUpdatedAt", s.getLastEmotionUpdatedAt());
        vo.put("messageCount", messageCount);
        vo.put("userNickname", user == null ? null : user.getNickname());
        vo.put("userAvatar", user == null ? null : user.getAvatar());
        return vo;
    }
}
