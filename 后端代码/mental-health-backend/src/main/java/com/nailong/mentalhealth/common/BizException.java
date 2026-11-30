package com.nailong.mentalhealth.common;

/** 业务异常：由全局异常处理器转成 { code: "-1", msg } */
public class BizException extends RuntimeException {

    public BizException(String message) {
        super(message);
    }
}
