package com.example.watcher.client;

import com.example.watcher.exception.MlDetectorException;
import com.example.watcher.model.AnomalyResponse;
import com.example.watcher.model.TelemetryRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.io.IOException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class RestMlAnomalyDetectorClientTest {

    private static final String BASE_URL = "http://ml.test";

    private MockRestServiceServer mockServer;
    private RestMlAnomalyDetectorClient client;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder().baseUrl(BASE_URL);
        mockServer = MockRestServiceServer.bindTo(builder).build();
        client = new RestMlAnomalyDetectorClient(builder.build());
    }

    @Test
    void predictMapsTelemetryToMlSnakeCaseContractAndDeserializesResponse() {
        mockServer.expect(requestTo(BASE_URL + "/predict"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().json("""
                        {
                          "service_name": "patient-service",
                          "cpu_usage": 92.4,
                          "memory_usage": 84.1,
                          "request_rate": 215.3,
                          "latency_ms": 780.2,
                          "error_rate": 8.7,
                          "kafka_lag": 1250.0,
                          "timestamp": null
                        }
                        """, true))
                .andRespond(withSuccess("""
                        {
                          "service_name": "patient-service",
                          "anomaly": true,
                          "anomaly_score": 0.91,
                          "detector": "isolation_forest",
                          "model_version": "isolation-forest-v1",
                          "timestamp": null
                        }
                        """, MediaType.APPLICATION_JSON));

        AnomalyResponse response = client.predict(telemetry());

        assertEquals("patient-service", response.serviceName());
        assertEquals(true, response.anomaly());
        assertEquals(0.91, response.anomalyScore());
        assertEquals("isolation_forest", response.detector());
        assertEquals("isolation-forest-v1", response.modelVersion());
        mockServer.verify();
    }

    @Test
    void serverErrorIsReportedAsDetectorUnavailable() {
        mockServer.expect(requestTo(BASE_URL + "/predict"))
                .andRespond(withServerError());

        MlDetectorException exception = assertThrows(MlDetectorException.class, () -> client.predict(telemetry()));

        assertEquals("DETECTOR_UNAVAILABLE", exception.status());
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, exception.httpStatus());
        mockServer.verify();
    }

    @Test
    void clientErrorIsReportedAsMlRequestRejected() {
        mockServer.expect(requestTo(BASE_URL + "/predict"))
                .andRespond(withStatus(HttpStatus.UNPROCESSABLE_ENTITY));

        MlDetectorException exception = assertThrows(MlDetectorException.class, () -> client.predict(telemetry()));

        assertEquals("ML_SERVICE_REJECTED", exception.status());
        assertEquals(HttpStatus.BAD_GATEWAY, exception.httpStatus());
        mockServer.verify();
    }

    @Test
    void malformedResponseIsReportedAsBadGateway() {
        mockServer.expect(requestTo(BASE_URL + "/predict"))
                .andRespond(withSuccess("not-json", MediaType.APPLICATION_JSON));

        MlDetectorException exception = assertThrows(MlDetectorException.class, () -> client.predict(telemetry()));

        assertEquals("ML_RESPONSE_INVALID", exception.status());
        assertEquals(HttpStatus.BAD_GATEWAY, exception.httpStatus());
        mockServer.verify();
    }

    @Test
    void timeoutIsDistinctFromAnomaly() {
        mockServer.expect(requestTo(BASE_URL + "/predict"))
                .andRespond(request -> {
                    throw new IOException("Read timed out");
                });

        MlDetectorException exception = assertThrows(MlDetectorException.class, () -> client.predict(telemetry()));

        assertEquals("DETECTOR_TIMEOUT", exception.status());
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, exception.httpStatus());
        mockServer.verify();
    }

    private TelemetryRequest telemetry() {
        return new TelemetryRequest("patient-service", 92.4, 84.1, 215.3, 780.2, 8.7, 1250.0, null);
    }
}