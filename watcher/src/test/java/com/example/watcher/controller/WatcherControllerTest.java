package com.example.watcher.controller;

import com.example.watcher.config.PolicyProperties;
import com.example.watcher.engine.DecisionEngine;
import com.example.watcher.engine.DefaultActionHandler;
import com.example.watcher.engine.IncidentTracker;
import com.example.watcher.engine.RecoveryExecutor;
import com.example.watcher.exception.ApiExceptionHandler;
import com.example.watcher.exception.MlDetectorException;
import com.example.watcher.client.MlAnomalyDetectorClient;
import com.example.watcher.model.AnomalyResponse;
import com.example.watcher.model.DetectorHealthResponse;
import com.example.watcher.model.TelemetryRequest;
import com.example.watcher.service.WatcherService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.MockMvc;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.setup.MockMvcBuilders.standaloneSetup;

class WatcherControllerTest {

    private FakeMlAnomalyDetectorClient detectorClient;
    private MockMvc mockMvc;

    private IncidentTracker incidentTracker;
    private RecoveryExecutor recoveryExecutor;
    private DecisionEngine decisionEngine;
    private PolicyProperties policyProperties;

    @BeforeEach
    void setUp() {
        detectorClient = new FakeMlAnomalyDetectorClient();
        incidentTracker = new IncidentTracker();
        PolicyProperties.ServicePolicy policy = new PolicyProperties.ServicePolicy(
                true, true, PolicyProperties.Criticality.STANDARD,
                java.util.List.of("RESTART_POD"), 2, java.time.Duration.ofMinutes(5), 3);
        policyProperties = new PolicyProperties(
                "v1.0", 2, java.time.Duration.ofMinutes(5), 3, java.time.Duration.ofMinutes(30),
                false, true, java.util.Map.of("patient-service", policy));
        decisionEngine = new DecisionEngine(policyProperties, incidentTracker);
        recoveryExecutor = new RecoveryExecutor(policyProperties, incidentTracker, new DefaultActionHandler());

        WatcherService watcherService = new WatcherService(
                detectorClient, decisionEngine, recoveryExecutor, incidentTracker, policyProperties);
        mockMvc = standaloneSetup(new WatcherController(watcherService), new HealthController())
                .setControllerAdvice(new ApiExceptionHandler())
                .build();
    }

    @Test
    void healthReportsWatcherUp() throws Exception {
        mockMvc.perform(get("/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void analyzeMapsTelemetryAndReturnsAnomalyPrediction() throws Exception {
        detectorClient.response = prediction(true, 0.91);

        mockMvc.perform(post("/api/v1/watcher/analyze")
                        .contentType("application/json")
                        .content(telemetryJson()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.service_name").value("patient-service"))
                .andExpect(jsonPath("$.anomaly").value(true))
                .andExpect(jsonPath("$.anomaly_score").value(0.91))
                .andExpect(jsonPath("$.detector").value("isolation_forest"))
                .andExpect(jsonPath("$.model_version").value("isolation-forest-v1"));

        assertEquals(new TelemetryRequest(
            "patient-service", 92.4, 84.1, 215.3, 780.2, 8.7, 1250.0, null), detectorClient.receivedTelemetry);
    }

    @Test
    void evaluateExecutesCompletePipeline() throws Exception {
        detectorClient.response = prediction(true, 0.91);

        // First evaluate call -> OBSERVE (persistence 1/2)
        mockMvc.perform(post("/api/v1/watcher/evaluate")
                        .contentType("application/json")
                        .content(telemetryJson()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.prediction.anomaly").value(true))
                .andExpect(jsonPath("$.decision.outcome").value("OBSERVE"));

        // Second evaluate call -> AUTO_HEAL_ELIGIBLE & dry-run recovery
        mockMvc.perform(post("/api/v1/watcher/evaluate")
                        .contentType("application/json")
                        .content(telemetryJson()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.decision.outcome").value("AUTO_HEAL_ELIGIBLE"))
                .andExpect(jsonPath("$.recovery.executed").value(true))
                .andExpect(jsonPath("$.recovery.dryRun").value(true));
    }

    @Test
    void evaluateHandlesDetectorFailureGracefullyAsUnsafe() throws Exception {
        detectorClient.failure = new MlDetectorException(
            "DETECTOR_UNAVAILABLE", HttpStatus.SERVICE_UNAVAILABLE, "ML anomaly detector is unavailable");

        mockMvc.perform(post("/api/v1/watcher/evaluate")
                        .contentType("application/json")
                        .content(telemetryJson()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.decision.outcome").value("UNKNOWN_OR_UNSAFE"))
                .andExpect(jsonPath("$.decision.reasonCode").value("DETECTOR_UNHEALTHY"));
    }

    @Test
    void decisionsReturnsAuditLog() throws Exception {
        detectorClient.response = prediction(false, 0.1);
        mockMvc.perform(post("/api/v1/watcher/analyze")
                .contentType("application/json")
                .content(telemetryJson()));

        mockMvc.perform(get("/api/v1/watcher/decisions"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());
    }

    @Test
    void policyReturnsActiveConfig() throws Exception {
        mockMvc.perform(get("/api/v1/watcher/policy"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.policyVersion").value("v1.0"))
                .andExpect(jsonPath("$.dryRun").value(true));
    }

    @Test
    void analyzeReturnsNormalPrediction() throws Exception {
        detectorClient.response = prediction(false, 0.12);

        mockMvc.perform(post("/api/v1/watcher/analyze")
                        .contentType("application/json")
                        .content(telemetryJson()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.anomaly").value(false));
    }

    @Test
    void invalidTelemetryIsRejectedBeforeCallingService() throws Exception {
        String invalidTelemetry = telemetryJson().replace("92.4", "120.0");

        mockMvc.perform(post("/api/v1/watcher/analyze")
                        .contentType("application/json")
                        .content(invalidTelemetry))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("INVALID_REQUEST"))
                .andExpect(jsonPath("$.details.cpuUsage").exists());

        assertNull(detectorClient.receivedTelemetry);
    }

    @Test
    void detectorFailureIsNotReportedAsAnomalyAndDoesNotExposeStackTrace() throws Exception {
        detectorClient.failure = new MlDetectorException(
            "DETECTOR_UNAVAILABLE", HttpStatus.SERVICE_UNAVAILABLE, "ML anomaly detector is unavailable");

        mockMvc.perform(post("/api/v1/watcher/analyze")
                        .contentType("application/json")
                        .content(telemetryJson()))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.status").value("DETECTOR_UNAVAILABLE"))
                .andExpect(jsonPath("$.message").value("ML anomaly detector is unavailable"))
                .andExpect(jsonPath("$.anomaly").doesNotExist())
                .andExpect(jsonPath("$.trace").doesNotExist());
    }

    private AnomalyResponse prediction(boolean anomaly, double score) {
        return new AnomalyResponse("patient-service", anomaly, score, "isolation_forest", "isolation-forest-v1", null);
    }

    private String telemetryJson() {
        return """
                {
                  "serviceName": "patient-service",
                  "cpuUsage": 92.4,
                  "memoryUsage": 84.1,
                  "requestRate": 215.3,
                  "latencyMs": 780.2,
                  "errorRate": 8.7,
                  "kafkaLag": 1250
                }
                """;
    }

    private static final class FakeMlAnomalyDetectorClient implements MlAnomalyDetectorClient {

        private AnomalyResponse response;
        private RuntimeException failure;
        private TelemetryRequest receivedTelemetry;

        @Override
        public AnomalyResponse predict(TelemetryRequest telemetry) {
            receivedTelemetry = telemetry;
            if (failure != null) {
                throw failure;
            }
            return response;
        }

        @Override
        public DetectorHealthResponse health() {
            return new DetectorHealthResponse("healthy", true, "isolation_forest", "isolation-forest-v1");
        }
    }
}