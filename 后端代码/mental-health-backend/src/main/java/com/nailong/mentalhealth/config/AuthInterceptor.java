package com.nailong.mentalhealth.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nailong.mentalhealth.common.TokenStore;
import com.nailong.mentalhealth.common.UserContext;
import com.nailong.mentalhealth.entity.User;
import com.nailong.mentalhealth.mapper.UserMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.util.Map;

/**
 * 登录态校验。前端把 token 放在自定义请求头 token 里。
 * 校验通过后把 userId 写进 ThreadLocal，Controller 里用 UserContext.require() 取。
 */
@Component
public class AuthInterceptor implements HandlerInterceptor {

    /** 只允许管理员访问的接口 */
    private static final String[] ADMIN_PATHS = {
            "/api/user/page",
            "/api/user/status",
            "/api/user/audit",
            "/api/dashboard/overview",
            "/api/consult/session/page",
            "/api/consult/session/detail",
            "/api/diary/page",
            "/api/knowledge/category/save",
            "/api/knowledge/category/update",
            "/api/knowledge/category/delete",
            "/api/knowledge/article/save",
            "/api/knowledge/article/update",
            "/api/knowledge/article/delete",
            "/api/knowledge/article/status",
    };

    private final TokenStore tokenStore;
    private final UserMapper userMapper;
    private final ObjectMapper json;

    public AuthInterceptor(TokenStore tokenStore, UserMapper userMapper, ObjectMapper json) {
        this.tokenStore = tokenStore;
        this.userMapper = userMapper;
        this.json = json;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
            throws Exception {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }

        String token = request.getHeader("token");
        Long userId = tokenStore.resolve(token);
        if (userId == null) {
            return reject(response, 401, "登录已过期，请重新登录");
        }

        User user = userMapper.selectById(userId);
        if (user == null) {
            return reject(response, 401, "用户不存在，请重新登录");
        }
        if (user.getStatus() != null && user.getStatus() == 0) {
            return reject(response, 403, "账号已被禁用，请联系管理员");
        }
        if (user.getStatus() != null && user.getStatus() == 2) {
            return reject(response, 403, "管理员申请审核中，暂不能使用功能");
        }

        if (isAdminPath(request.getRequestURI()) && !Integer.valueOf(2).equals(user.getUserType())) {
            return reject(response, 403, "无权访问该接口");
        }

        UserContext.set(userId);
        return true;
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler,
                                Exception ex) {
        UserContext.clear();
    }

    private boolean isAdminPath(String uri) {
        for (String path : ADMIN_PATHS) {
            if (uri.equals(path)) {
                return true;
            }
        }
        return false;
    }

    private boolean reject(HttpServletResponse response, int status, String msg) throws Exception {
        response.setStatus(status);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write(json.writeValueAsString(Map.of("code", "-1", "msg", msg)));
        return false;
    }
}
