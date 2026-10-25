package com.example.clinical.exception;

public class ClinicalDomainException extends RuntimeException {
    public ClinicalDomainException(String message) {
        super(message);
    }

    public ClinicalDomainException(String message, Throwable cause) {
        super(message, cause);
    }
}
