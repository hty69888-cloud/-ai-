package com.nailong.mentalhealth.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

@Data
@TableName("knowledge_article")
public class KnowledgeArticle {

    /** 库里是 UUID 字符串，由后端生成 */
    @TableId(type = IdType.INPUT)
    private String id;
    private Long categoryId;
    private String title;
    private String summary;
    private String content;
    private String coverImage;
    private String tags;
    private Long authorId;
    private Integer readCount;
    /** 0 草稿，1 已发布，2 已下线 */
    private Integer status;
    private String publishedAt;
    private String createdAt;
    private String updatedAt;
}
