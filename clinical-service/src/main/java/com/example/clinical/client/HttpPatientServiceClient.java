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
        if (patientId == null) {
            throw new PatientNotFoundException(null);
        }

        try {
            restClient.get()
                    .uri("/patients/{id}", patientId)
                    .retrieve()
                    .onStatus(status -> status.value() == HttpStatus.NOT_FOUND.value(), (request, response) -> {
                        throw new PatientNotFoundException(patientId);
                    })
                    .onStatus(HttpStatusCode::is5xxServerError, (request, response) -> {
                        throw new UpstreamServiceException("Patient service returned server error: " + response.getStatusCode());
                    })
                    .toBodilessEntity();
        } catch (PatientNotFoundException e) {
            throw e;
        } catch (ResourceAccessException e) {
            throw new UpstreamServiceException("Patient service unreachable or timed out: " + e.getMessage(), e);
        } catch (RestClientResponseException e) {
            if (e.getStatusCode().value() == HttpStatus.NOT_FOUND.value()) {
                throw new PatientNotFoundException(patientId);
            }
            throw new UpstreamServiceException("Unexpected upstream Patient service error: " + e.getStatusCode(), e);
        } catch (Exception e) {
            if (e instanceof UpstreamServiceException upstreamEx) {
                throw upstreamEx;
            }
            throw new UpstreamServiceException("Failed to verify patient existence: " + e.getMessage(), e);
        }
    }
}
