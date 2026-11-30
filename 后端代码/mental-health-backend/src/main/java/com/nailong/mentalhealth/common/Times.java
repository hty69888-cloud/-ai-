package com.nailong.mentalhealth.common;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

public final class Times {

    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final DateTimeFormatter PRETTY = DateTimeFormatter.ofPattern("yyyy/MM/dd HH:mm:ss");

    private Times() {
    }

    /** 和库里 datetime 的展示格式一致：'YYYY-MM-DD HH:mm:ss' */
    public static String now() {
        return LocalDateTime.now().format(FMT);
    }

    /** 会话标题里的时间：'YYYY/MM/DD HH:mm:ss'（和种子数据的标题格式一致） */
    public static String pretty() {
        return LocalDateTime.now().format(PRETTY);
    }
}
