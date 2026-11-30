package com.nailong.mentalhealth.controller;

import com.nailong.mentalhealth.common.PageResult;
import com.nailong.mentalhealth.common.Query;
import com.nailong.mentalhealth.common.R;
import com.nailong.mentalhealth.service.ConsultService;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/consult/session")
public class ConsultController {

    private final ConsultService consultService;

    public ConsultController(ConsultService consultService) {
        this.consultService = consultService;
    }

    @PostMapping("/page")
    public R<PageResult<Map<String, Object>>> page(@RequestBody(required = false) Map<String, Object> body) {
        return R.ok(consultService.page(new Query(body)));
    }

    @PostMapping("/detail")
    public R<Map<String, Object>> detail(@RequestBody Map<String, Object> body) {
        Object id = body.get("id");
        return R.ok(consultService.detail(id == null ? null : Long.valueOf(String.valueOf(id))));
    }
}
