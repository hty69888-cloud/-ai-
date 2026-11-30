package com.nailong.mentalhealth.controller;

import com.nailong.mentalhealth.common.PageResult;
import com.nailong.mentalhealth.common.Query;
import com.nailong.mentalhealth.common.R;
import com.nailong.mentalhealth.common.UserContext;
import com.nailong.mentalhealth.service.ConsultService;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/** 用户端的 AI 问答：会话列表、历史消息、发消息 */
@RestController
@RequestMapping("/api/consult")
public class ChatController {

    private final ConsultService consultService;

    public ChatController(ConsultService consultService) {
        this.consultService = consultService;
    }

    @PostMapping("/session/my")
    public R<PageResult<Map<String, Object>>> mySessions(@RequestBody(required = false) Map<String, Object> body) {
        return R.ok(consultService.mySessions(UserContext.require(), new Query(body)));
    }

    @PostMapping("/chat/history")
    public R<Map<String, Object>> history(@RequestBody Map<String, Object> body) {
        return R.ok(consultService.history(UserContext.require(), longVal(body.get("sessionId"))));
    }

    /** 当前用户的情绪记忆快照 + 带记忆的开场白 */
    @PostMapping("/state")
    public R<Map<String, Object>> state() {
        return R.ok(consultService.state(UserContext.require()));
    }

    @PostMapping("/chat")
    public R<Map<String, Object>> chat(@RequestBody Map<String, Object> body) {
        return R.ok(consultService.chat(UserContext.require(),
                longVal(body.get("sessionId")), str(body.get("content"))));
    }

    private static Long longVal(Object value) {
        if (value == null || String.valueOf(value).isBlank()) {
            return null;
        }
        try {
            return Long.valueOf(String.valueOf(value).trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static String str(Object value) {
        return value == null ? null : String.valueOf(value);
    }
}
