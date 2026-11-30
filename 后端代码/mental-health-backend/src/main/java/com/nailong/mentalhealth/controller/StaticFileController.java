package com.nailong.mentalhealth.controller;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Locale;
import java.util.concurrent.TimeUnit;

/**
 * 上传图片的静态访问。
 *
 * 不用 WebMvcConfigurer 的 addResourceHandler，是因为种子数据里引用的
 * 头像 / 封面文件本来就不在 uploads 目录，直接 404 会让页面出现一片破图。
 * 这里找不到文件时返回一张奶龙占位图，和 Mock 服务的行为保持一致。
 */
@RestController
@RequestMapping("/files")
public class StaticFileController {

    private static final String PLACEHOLDER = """
            <svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
              <rect width="120" height="120" rx="24" fill="#ffd93b"/>
              <circle cx="42" cy="52" r="12" fill="#9bc98a" stroke="#2b2a26" stroke-width="4"/>
              <circle cx="78" cy="52" r="12" fill="#9bc98a" stroke="#2b2a26" stroke-width="4"/>
              <circle cx="42" cy="56" r="4" fill="#2b2a26"/><circle cx="78" cy="56" r="4" fill="#2b2a26"/>
              <path d="M40 84 Q60 98 80 84" fill="none" stroke="#2b2a26" stroke-width="5" stroke-linecap="round"/>
            </svg>
            """;

    @Value("${app.upload-dir:./uploads}")
    private String uploadDir;

    @GetMapping("/**")
    public ResponseEntity<byte[]> serve(HttpServletRequest request) throws IOException {
        String uri = request.getRequestURI();
        String rel = URLDecoder.decode(uri.substring("/files/".length()), StandardCharsets.UTF_8);

        Path base = Paths.get(uploadDir).toAbsolutePath().normalize();
        Path target = base.resolve(rel).normalize();

        // 防目录穿越：解析后的真实路径必须还在 uploads 里
        if (target.startsWith(base) && Files.isRegularFile(target)) {
            return ResponseEntity.ok()
                    .contentType(mediaTypeOf(target.toString()))
                    .cacheControl(CacheControl.maxAge(7, TimeUnit.DAYS))
                    .body(Files.readAllBytes(target));
        }

        return ResponseEntity.ok()
                .contentType(MediaType.valueOf("image/svg+xml;charset=UTF-8"))
                .cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS))
                .body(PLACEHOLDER.getBytes(StandardCharsets.UTF_8));
    }

    private static MediaType mediaTypeOf(String name) {
        String n = name.toLowerCase(Locale.ROOT);
        if (n.endsWith(".png")) {
            return MediaType.IMAGE_PNG;
        }
        if (n.endsWith(".gif")) {
            return MediaType.IMAGE_GIF;
        }
        if (n.endsWith(".jpg") || n.endsWith(".jpeg")) {
            return MediaType.IMAGE_JPEG;
        }
        if (n.endsWith(".webp")) {
            return MediaType.valueOf("image/webp");
        }
        if (n.endsWith(".svg")) {
            return MediaType.valueOf("image/svg+xml");
        }
        return MediaType.APPLICATION_OCTET_STREAM;
    }
}
