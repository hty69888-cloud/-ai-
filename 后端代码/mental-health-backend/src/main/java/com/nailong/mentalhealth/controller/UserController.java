package com.nailong.mentalhealth.controller;

import com.nailong.mentalhealth.common.PageResult;
import com.nailong.mentalhealth.common.Query;
import com.nailong.mentalhealth.common.R;
import com.nailong.mentalhealth.common.TokenStore;
import com.nailong.mentalhealth.common.UserContext;
import com.nailong.mentalhealth.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/user")
public class UserController {

    private final UserService userService;
    private final TokenStore tokenStore;

    public UserController(UserService userService, TokenStore tokenStore) {
        this.userService = userService;
        this.tokenStore = tokenStore;
    }

    @PostMapping("/login")
    public R<Map<String, Object>> login(@RequestBody(required = false) Map<String, Object> body) {
        Map<String, Object> safe = body == null ? Map.of() : body;
        return R.ok(userService.login(str(safe.get("username")), str(safe.get("password"))));
    }

    @PostMapping("/register")
    public R<Map<String, Object>> register(@RequestBody Map<String, Object> body) {
        return R.ok(userService.register(body));
    }

    @GetMapping("/info")
    public R<Map<String, Object>> info() {
        return R.ok(userService.profileById(UserContext.require()));
    }

    @PostMapping("/logout")
    public R<Void> logout(HttpServletRequest request) {
        tokenStore.remove(request.getHeader("token"));
        return R.ok();
    }

    @PostMapping("/page")
    public R<PageResult<Map<String, Object>>> page(@RequestBody(required = false) Map<String, Object> body) {
        return R.ok(userService.page(new Query(body)));
    }

    @PostMapping("/status")
    public R<Map<String, Object>> status(@RequestBody Map<String, Object> body) {
        Object id = body.get("id");
        Object status = body.get("status");
        if (id == null || status == null) {
            throw new com.nailong.mentalhealth.common.BizException("参数不完整");
        }
        return R.ok(userService.changeStatus(Long.valueOf(String.valueOf(id)),
                Integer.valueOf(String.valueOf(status))));
    }

    /** 管理员审核「申请管理员」的账号：pass=true 通过，false 拒绝 */
    @PostMapping("/audit")
    public R<Map<String, Object>> audit(@RequestBody Map<String, Object> body) {
        Object id = body.get("id");
        if (id == null) {
            throw new com.nailong.mentalhealth.common.BizException("参数不完整");
        }
        Object pass = body.get("pass");
        boolean approved = Boolean.TRUE.equals(pass) || "true".equalsIgnoreCase(String.valueOf(pass));
        return R.ok(userService.audit(Long.valueOf(String.valueOf(id)), approved));
    }

    private static String str(Object value) {
        return value == null ? null : String.valueOf(value).trim();
    }
}
