package com.example.clinical.exception;

public class UpstreamServiceException extends ClinicalDomainException {
    public UpstreamServiceException(String message) {
        super(message);
    }

    public UpstreamServiceException(String message, Throwable cause) {
        super(message, cause);
    }
}
