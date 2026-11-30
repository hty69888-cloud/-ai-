package com.nailong.mentalhealth.service;

import com.nailong.mentalhealth.common.BizException;
import com.nailong.mentalhealth.common.UserContext;
import com.nailong.mentalhealth.entity.SysFileInfo;
import com.nailong.mentalhealth.mapper.SysFileInfoMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
public class FileService {

    private static final Set<String> ALLOWED_EXT =
            Set.of(".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".svg");

    private final SysFileInfoMapper fileInfoMapper;

    @Value("${app.upload-dir:./uploads}")
    private String uploadDir;

    public FileService(SysFileInfoMapper fileInfoMapper) {
        this.fileInfoMapper = fileInfoMapper;
    }

    public Map<String, Object> upload(MultipartFile file, String businessType,
                                      String businessId, String businessField) {
        if (file == null || file.isEmpty()) {
            throw new BizException("请选择要上传的文件");
        }

        String originalName = file.getOriginalFilename() == null ? "file" : file.getOriginalFilename();
        String ext = extensionOf(originalName);
        if (!ALLOWED_EXT.contains(ext)) {
            throw new BizException("只支持上传图片文件（jpg / png / gif / webp）");
        }

        // 按业务类型分目录：头像 user_avatar，其余（文章封面）article。
        // 目录名沿用 SQL 里的 "bussiness" 拼写，保持 file_path 一致
        String subDir = "USER_AVATAR".equalsIgnoreCase(businessType) ? "user_avatar" : "article";
        String relDir = "bussiness/" + subDir;
        Path dir = Paths.get(uploadDir, relDir).toAbsolutePath().normalize();
        String fileName = System.currentTimeMillis() + ext;

        try {
            Files.createDirectories(dir);
            file.transferTo(dir.resolve(fileName).toFile());
        } catch (IOException e) {
            throw new BizException("文件保存失败，请稍后重试");
        }

        String filePath = "/files/" + relDir + "/" + fileName;
        SysFileInfo info = new SysFileInfo();
        info.setOriginalName(originalName);
        info.setFilePath(filePath);
        info.setFileSize(file.getSize());
        info.setFileType("IMG");
        info.setBusinessType(businessType);
        info.setBusinessId(businessId);
        info.setBusinessField(businessField);
        info.setUploadUserId(UserContext.get());
        info.setIsTemp(0);
        info.setStatus(1);
        fileInfoMapper.insert(info);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", info.getId());
        result.put("filePath", filePath);
        result.put("originalName", originalName);
        return result;
    }

    private static String extensionOf(String name) {
        int dot = name.lastIndexOf('.');
        return dot < 0 ? "" : name.substring(dot).toLowerCase(Locale.ROOT);
    }
}
