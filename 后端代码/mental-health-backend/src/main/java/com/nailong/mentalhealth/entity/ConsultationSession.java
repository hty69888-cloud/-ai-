package com.nailong.mentalhealth.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

@Data
@TableName("consultation_session")
public class ConsultationSession {

    @TableId(type = IdType.AUTO)
    private Long id;
    private Long userId;
    private String sessionTitle;
    private String startedAt;
    /** JSON 字符串，接口输出时转成对象 */
    private String lastEmotionAnalysis;
    private String lastEmotionUpdatedAt;

    /** 表里没有这一列，查询时按 session_id 统计后回填 */
    @TableField(exist = false)
    private Integer messageCount;

    @TableField(exist = false)
    private String userNickname;

    @TableField(exist = false)
    private String userAvatar;
}
