package com.nailong.mentalhealth.controller;

import com.nailong.mentalhealth.common.R;
import com.nailong.mentalhealth.service.FileService;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/file")
public class FileController {

    private final FileService fileService;

    public FileController(FileService fileService) {
        this.fileService = fileService;
    }

    @PostMapping("/upload")
    public R<Map<String, Object>> upload(@RequestParam("file") MultipartFile file,
                                         @RequestParam(required = false) String businessType,
                                         @RequestParam(required = false) String businessId,
                                         @RequestParam(required = false) String businessField) {
        return R.ok(fileService.upload(file, businessType, businessId, businessField));
    }
}
