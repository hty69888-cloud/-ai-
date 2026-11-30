package com.nailong.mentalhealth.common;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Data;

/**
 * 统一响应体。
 *
 * 约定与前端 request.js 严格对齐：
 *   成功：{ "code": 200, "data": ... }
 *   失败：{ "code": "-1", "msg": "..." }
 * 失败时 HTTP 状态码仍然是 200，否则 axios 会走 reject 分支，绕过前端提示。
 */
@Data
@JsonInclude(JsonInclude.Include.NON_NULL)
public class R<T> {

    private Object code;
    private T data;
    private String msg;

    public static <T> R<T> ok(T data) {
        R<T> r = new R<>();
        r.code = 200;
        r.data = data;
        return r;
    }

    public static <T> R<T> ok() {
        return ok(null);
    }

    /** code 必须是字符串 "-1"：前端用的是严格相等判断 */
    public static <T> R<T> fail(String msg) {
        R<T> r = new R<>();
        r.code = "-1";
        r.msg = msg;
        return r;
    }
}
