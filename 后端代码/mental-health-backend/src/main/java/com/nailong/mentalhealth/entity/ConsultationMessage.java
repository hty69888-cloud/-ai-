package com.nailong.mentalhealth.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

@Data
@TableName("consultation_message")
public class ConsultationMessage {

    @TableId(type = IdType.AUTO)
    private Long id;
    private Long sessionId;
    /** 1 用户，2 AI 助手 */
    private Integer senderType;
    /** 1 文本 */
    private Integer messageType;
    private String content;
    private String emotionTag;
    private String aiModel;
    private String createdAt;
}
