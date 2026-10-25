package com.example.clinical.exception;

public class LineageConflictException extends ClinicalDomainException {
    public LineageConflictException(String message) {
        super(message);
    }
}
