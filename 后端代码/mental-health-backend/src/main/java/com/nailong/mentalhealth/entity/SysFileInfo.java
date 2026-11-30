package com.nailong.mentalhealth.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

@Data
@TableName("sys_file_info")
public class SysFileInfo {

    @TableId(type = IdType.AUTO)
    private Long id;
    private String originalName;
    private String filePath;
    private Long fileSize;
    private String fileType;
    private String businessType;
    private String businessId;
    private String businessField;
    private Long uploadUserId;
    private Integer isTemp;
    private Integer status;
    private String createTime;
    private String expireTime;
}
