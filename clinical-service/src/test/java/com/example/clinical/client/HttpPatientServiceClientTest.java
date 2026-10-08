package com.example.clinical.client;

import com.example.clinical.exception.PatientNotFoundException;
import com.example.clinical.exception.UpstreamServiceException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.net.SocketTimeoutException;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withException;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class HttpPatientServiceClientTest {

    private MockRestServiceServer mockServer;
    private PatientServiceClient client;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        this.mockServer = MockRestServiceServer.bindTo(builder).build();
        this.client = new HttpPatientServiceClient("http://localhost:8082", builder);
    }

    @Test
    @DisplayName("Existing patient returns 200 and verification proceeds")
    void existingPatientProceeds() {
        mockServer.expect(requestTo("http://localhost:8082/patients/1001"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess("{\"id\":1001,\"firstName\":\"John\"}", MediaType.APPLICATION_JSON));

        assertDoesNotThrow(() -> client.verifyPatientExists(1001L));
        mockServer.verify();
    }

    @Test
    @DisplayName("Patient not found (404) throws PatientNotFoundException")
    void patientNotFoundThrowsException() {
        mockServer.expect(requestTo("http://localhost:8082/patients/9999"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withStatus(HttpStatus.NOT_FOUND));

        assertThrows(PatientNotFoundException.class, () -> client.verifyPatientExists(9999L));
        mockServer.verify();
    }

    @Test
    @DisplayName("Patient service unavailable (500) throws UpstreamServiceException")
    void upstreamServiceErrorThrowsException() {
        mockServer.expect(requestTo("http://localhost:8082/patients/1001"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withServerError());

        assertThrows(UpstreamServiceException.class, () -> client.verifyPatientExists(1001L));
        mockServer.verify();
    }

    @Test
    @DisplayName("Patient service timeout/network error throws UpstreamServiceException")
    void upstreamTimeoutThrowsException() {
        mockServer.expect(requestTo("http://localhost:8082/patients/1001"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withException(new SocketTimeoutException("Connection timed out")));

        assertThrows(UpstreamServiceException.class, () -> client.verifyPatientExists(1001L));
        mockServer.verify();
    }

    @Test
    @DisplayName("Null patient id throws PatientNotFoundException")
    void nullPatientIdThrowsException() {
        assertThrows(PatientNotFoundException.class, () -> client.verifyPatientExists(null));
    }
}
