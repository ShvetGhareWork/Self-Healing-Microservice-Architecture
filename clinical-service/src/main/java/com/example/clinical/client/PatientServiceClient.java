package com.example.clinical.client;

public interface PatientServiceClient {
    /**
     * Verifies that a patient exists in the authoritative Patient Service.
     *
     * @param patientId external patient identifier
     * @throws com.example.clinical.exception.PatientNotFoundException if patient does not exist (404)
     * @throws com.example.clinical.exception.UpstreamServiceException if patient service is unavailable (503)
     */
    void verifyPatientExists(Long patientId);
}
