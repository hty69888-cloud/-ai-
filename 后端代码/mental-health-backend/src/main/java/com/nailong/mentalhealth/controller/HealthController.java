package com.nailong.mentalhealth.controller;

import com.nailong.mentalhealth.common.R;
import com.nailong.mentalhealth.mapper.KnowledgeArticleMapper;
import com.nailong.mentalhealth.mapper.UserMapper;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class HealthController {

    private final UserMapper userMapper;
    private final KnowledgeArticleMapper articleMapper;

    public HealthController(UserMapper userMapper, KnowledgeArticleMapper articleMapper) {
        this.userMapper = userMapper;
        this.articleMapper = articleMapper;
    }

    @GetMapping("/health")
    public R<Map<String, Object>> health() {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("status", "ok");
        data.put("users", userMapper.selectCount(null));
        data.put("articles", articleMapper.selectCount(null));
        return R.ok(data);
    }
}
