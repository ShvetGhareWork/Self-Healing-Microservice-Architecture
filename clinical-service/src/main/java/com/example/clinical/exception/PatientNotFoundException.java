package com.example.clinical.exception;

public class PatientNotFoundException extends ResourceNotFoundException {
    public PatientNotFoundException(Long patientId) {
        super("Patient not found with id: " + patientId);
    }
}
