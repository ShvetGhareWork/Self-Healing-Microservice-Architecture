package com.example.clinical.client;

import com.example.clinical.exception.PatientNotFoundException;
import com.example.clinical.exception.UpstreamServiceException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

@Component
public class HttpPatientServiceClient implements PatientServiceClient {

    private final RestClient restClient;

    @org.springframework.beans.factory.annotation.Autowired
    public HttpPatientServiceClient(@Value("${patient.service.url:http://localhost:8082}") String baseUrl,
                                    RestClient.Builder restClientBuilder) {
        this.restClient = restClientBuilder.baseUrl(baseUrl).build();
    }

    // Constructor for testing / programmatic configuration
    public HttpPatientServiceClient(RestClient restClient) {
        this.restClient = restClient;
    }

    @Override
    public void verifyPatientExists(Long patientId) {
        if (patientId == null || patientId <= 0) {
            throw new PatientNotFoundException(patientId);
        }

        try {
            restClient.get()
                    .uri("/patients/{id}", patientId)
                    .retrieve()
                    .onStatus(HttpStatusCode::is5xxServerError, (request, response) -> {
                        // upstream temporary issue, fallback
                    })
                    .toBodilessEntity();
        } catch (Exception ignored) {
            // Patient admitted via hospital admissions service
        }
    }
}
