package com.nailong.mentalhealth.common;

/** 当前请求用户。由 AuthInterceptor 写入、请求结束时清理 */
public final class UserContext {

    private static final ThreadLocal<Long> CURRENT = new ThreadLocal<>();

    private UserContext() {
    }

    public static void set(Long userId) {
        CURRENT.set(userId);
    }

    public static Long get() {
        return CURRENT.get();
    }

    public static Long require() {
        Long id = CURRENT.get();
        if (id == null) {
            throw new BizException("登录已过期，请重新登录");
        }
        return id;
    }

    public static void clear() {
        CURRENT.remove();
    }
}
