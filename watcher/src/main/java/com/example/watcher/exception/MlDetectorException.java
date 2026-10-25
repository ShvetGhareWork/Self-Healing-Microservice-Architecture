package com.example.watcher.exception;

import org.springframework.http.HttpStatus;

public class MlDetectorException extends RuntimeException {

    private final String status;
    private final HttpStatus httpStatus;

    public MlDetectorException(String status, HttpStatus httpStatus, String message) {
        super(message);
        this.status = status;
        this.httpStatus = httpStatus;
    }

    public String status() {
        return status;
    }

    public HttpStatus httpStatus() {
        return httpStatus;
    }
}