package com.example.clinical.exception;

public class InvalidClinicalOperationException extends ClinicalDomainException {
    public InvalidClinicalOperationException(String message) {
        super(message);
    }
}
