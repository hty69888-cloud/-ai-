package com.nailong.mentalhealth.common;

import java.util.Collections;
import java.util.Map;

/**
 * 前端分页请求约定：{ "params": { "currentPage": 1, "size": 10, ... } }
 * 这里把 params 取出来，并统一处理页码 / 空字符串。
 */
public class Query {

    private final Map<String, Object> params;

    @SuppressWarnings("unchecked")
    public Query(Map<String, Object> body) {
        Object raw = body == null ? null : body.get("params");
        this.params = raw instanceof Map ? (Map<String, Object>) raw : Collections.emptyMap();
    }

    public String str(String key) {
        Object v = params.get(key);
        if (v == null) {
            return null;
        }
        String s = String.valueOf(v).trim();
        return s.isEmpty() ? null : s;
    }

    public Integer intVal(String key) {
        String s = str(key);
        if (s == null) {
            return null;
        }
        try {
            return Integer.valueOf(s);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    public long currentPage() {
        long v = longVal("currentPage", 1);
        return v < 1 ? 1 : v;
    }

    public long size() {
        long v = longVal("size", 10);
        if (v < 1) {
            return 10;
        }
        return Math.min(v, 100);
    }

    private long longVal(String key, long def) {
        String s = str(key);
        if (s == null) {
            return def;
        }
        try {
            return Long.parseLong(s);
        } catch (NumberFormatException e) {
            return def;
        }
    }
}
