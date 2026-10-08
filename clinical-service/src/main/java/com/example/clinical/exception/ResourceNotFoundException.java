package com.example.clinical.exception;

public class ResourceNotFoundException extends ClinicalDomainException {
    public ResourceNotFoundException(String message) {
        super(message);
    }
}
