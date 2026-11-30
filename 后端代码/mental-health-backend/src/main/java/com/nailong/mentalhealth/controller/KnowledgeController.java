package com.nailong.mentalhealth.controller;

import com.nailong.mentalhealth.common.PageResult;
import com.nailong.mentalhealth.common.Query;
import com.nailong.mentalhealth.common.R;
import com.nailong.mentalhealth.service.KnowledgeService;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/knowledge")
public class KnowledgeController {

    private final KnowledgeService knowledgeService;

    public KnowledgeController(KnowledgeService knowledgeService) {
        this.knowledgeService = knowledgeService;
    }

    /* ---------------- 分类 ---------------- */

    @PostMapping("/category/tree")
    public R<List<Map<String, Object>>> categoryTree() {
        return R.ok(knowledgeService.categoryTree());
    }

    @PostMapping("/category/list")
    public R<List<Map<String, Object>>> categoryList() {
        return R.ok(knowledgeService.categoryList());
    }

    @PostMapping("/category/save")
    public R<Map<String, Object>> categorySave(@RequestBody Map<String, Object> body) {
        return R.ok(knowledgeService.categorySave(body));
    }

    @PostMapping("/category/update")
    public R<Map<String, Object>> categoryUpdate(@RequestBody Map<String, Object> body) {
        return R.ok(knowledgeService.categoryUpdate(body));
    }

    @PostMapping("/category/delete")
    public R<Void> categoryDelete(@RequestBody Map<String, Object> body) {
        knowledgeService.categoryDelete(longVal(body.get("id")));
        return R.ok();
    }

    /* ---------------- 文章 ---------------- */

    @PostMapping("/article/page")
    public R<PageResult<Map<String, Object>>> articlePage(@RequestBody(required = false) Map<String, Object> body) {
        return R.ok(knowledgeService.articlePage(new Query(body)));
    }

    @PostMapping("/article/detail")
    public R<Map<String, Object>> articleDetail(@RequestBody Map<String, Object> body) {
        return R.ok(knowledgeService.articleDetail(str(body.get("id"))));
    }

    @PostMapping("/article/save")
    public R<Map<String, Object>> articleSave(@RequestBody Map<String, Object> body) {
        return R.ok(knowledgeService.articleSave(body));
    }

    @PostMapping("/article/update")
    public R<Map<String, Object>> articleUpdate(@RequestBody Map<String, Object> body) {
        return R.ok(knowledgeService.articleUpdate(body));
    }

    @PostMapping("/article/delete")
    public R<Void> articleDelete(@RequestBody Map<String, Object> body) {
        knowledgeService.articleDelete(str(body.get("id")));
        return R.ok();
    }

    @PostMapping("/article/status")
    public R<Map<String, Object>> articleStatus(@RequestBody Map<String, Object> body) {
        return R.ok(knowledgeService.articleStatus(str(body.get("id")),
                Integer.valueOf(String.valueOf(body.get("status")))));
    }

    private static String str(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    private static Long longVal(Object value) {
        return value == null ? null : Long.valueOf(String.valueOf(value));
    }
}
