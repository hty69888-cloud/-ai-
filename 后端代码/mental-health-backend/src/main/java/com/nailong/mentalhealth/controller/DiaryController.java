package com.nailong.mentalhealth.controller;

import com.nailong.mentalhealth.common.PageResult;
import com.nailong.mentalhealth.common.Query;
import com.nailong.mentalhealth.common.R;
import com.nailong.mentalhealth.common.UserContext;
import com.nailong.mentalhealth.service.DiaryService;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/diary")
public class DiaryController {

    private final DiaryService diaryService;

    public DiaryController(DiaryService diaryService) {
        this.diaryService = diaryService;
    }

    @PostMapping("/page")
    public R<PageResult<Map<String, Object>>> page(@RequestBody(required = false) Map<String, Object> body) {
        return R.ok(diaryService.page(new Query(body)));
    }

    /** 用户端：我的日记 */
    @PostMapping("/my")
    public R<PageResult<Map<String, Object>>> my(@RequestBody(required = false) Map<String, Object> body) {
        return R.ok(diaryService.myPage(UserContext.require(), new Query(body)));
    }

    @PostMapping("/save")
    public R<Map<String, Object>> save(@RequestBody Map<String, Object> body) {
        return R.ok(diaryService.save(body));
    }
}
