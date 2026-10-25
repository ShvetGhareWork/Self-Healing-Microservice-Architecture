package com.example.clinical.exception;

public class UnauthorizedClinicalOperationException extends ClinicalDomainException {
    public UnauthorizedClinicalOperationException(String message) {
        super(message);
    }
}
