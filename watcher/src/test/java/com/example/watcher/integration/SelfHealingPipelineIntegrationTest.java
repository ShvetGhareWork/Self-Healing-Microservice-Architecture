package com.example.watcher.integration;

import com.example.watcher.client.MlAnomalyDetectorClient;
import com.example.watcher.model.AnomalyResponse;
import com.example.watcher.model.DecisionOutcome;
import com.example.watcher.model.DetectorHealthResponse;
import com.example.watcher.model.TelemetryEvaluationResult;
import com.example.watcher.model.TelemetryRequest;
import com.example.watcher.service.WatcherService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.annotation.DirtiesContext;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class SelfHealingPipelineIntegrationTest {

    @Autowired
    private WatcherService watcherService;

    @Autowired
    private MockMlClient mockMlClient;

    @BeforeEach
    void setUp() {
        mockMlClient.reset();
    }

    @Test
    @DisplayName("End-to-End: Normal telemetry produces NORMAL decision with no recovery")
    void normalTelemetryFlow() {
        mockMlClient.setAnomaly(false, 0.12);

        TelemetryRequest request = new TelemetryRequest(
                "patient-service", 25.0, 45.0, 150.0, 35.0, 0.05, 10.0, null
        );

        TelemetryEvaluationResult result = watcherService.evaluateTelemetry(request);

        assertNotNull(result.prediction());
        assertFalse(result.prediction().anomaly());
        assertEquals(DecisionOutcome.NORMAL, result.decision().outcome());
        assertEquals("NO_ANOMALY", result.decision().reasonCode());
        assertNull(result.recovery());
    }

    @Test
    @DisplayName("End-to-End: Anomaly persistence leading to dry-run auto-heal, then cooldown suppression")
    void anomalyPersistenceAndCooldownLifecycle() {
        mockMlClient.setAnomaly(true, 0.94);

        TelemetryRequest spikeRequest = new TelemetryRequest(
                "patient-service", 95.0, 92.0, 450.0, 1200.0, 15.0, 8000.0, null
        );

        // Sample 1: persistence = 1/3 -> OBSERVE
        TelemetryEvaluationResult step1 = watcherService.evaluateTelemetry(spikeRequest);
        assertEquals(DecisionOutcome.OBSERVE, step1.decision().outcome());
        assertEquals(1, step1.decision().anomalyPersistenceCount());
        assertNull(step1.recovery());

        // Sample 2: persistence = 2/3 -> OBSERVE
        TelemetryEvaluationResult step2 = watcherService.evaluateTelemetry(spikeRequest);
        assertEquals(DecisionOutcome.OBSERVE, step2.decision().outcome());
        assertEquals(2, step2.decision().anomalyPersistenceCount());
        assertNull(step2.recovery());

        // Sample 3: persistence = 3/3 -> AUTO_HEAL_ELIGIBLE -> RecoveryExecutor dry-run executes
        TelemetryEvaluationResult step3 = watcherService.evaluateTelemetry(spikeRequest);
        assertEquals(DecisionOutcome.AUTO_HEAL_ELIGIBLE, step3.decision().outcome());
        assertEquals(3, step3.decision().anomalyPersistenceCount());
        assertNotNull(step3.recovery());
        assertTrue(step3.recovery().executed());
        assertTrue(step3.recovery().dryRun());
        assertTrue(step3.recovery().success());
        assertEquals("RESTART_POD", step3.recovery().action());

        // Sample 4: Anomaly continues immediately after recovery -> SUPPRESSED (COOLDOWN_ACTIVE)
        // (Even if new samples arrive, recovery is locked by cooldown)
        // Satisfy persistence for the next check
        watcherService.evaluateTelemetry(spikeRequest);
        watcherService.evaluateTelemetry(spikeRequest);
        TelemetryEvaluationResult step4 = watcherService.evaluateTelemetry(spikeRequest);
        assertEquals(DecisionOutcome.SUPPRESSED, step4.decision().outcome());
        assertEquals("COOLDOWN_ACTIVE", step4.decision().reasonCode());
    }

    @Test
    @DisplayName("End-to-End: In-flight critical transaction prevents auto-heal and demands human approval")
    void transactionInFlightSafetyCheck() {
        mockMlClient.setAnomaly(true, 0.95);

        // Pre-condition persistence to 2
        TelemetryRequest normalSpike = new TelemetryRequest(
                "patient-service", 95.0, 90.0, 400.0, 900.0, 12.0, 5000.0, null
        );
        watcherService.evaluateTelemetry(normalSpike);
        watcherService.evaluateTelemetry(normalSpike);

        // Sample 3 with transaction in flight
        TelemetryRequest txInFlightRequest = new TelemetryRequest(
                "patient-service", 95.0, 90.0, 400.0, 900.0, 12.0, 5000.0, null,
                "patient-pod-7b9", true // transaction in flight!
        );

        TelemetryEvaluationResult result = watcherService.evaluateTelemetry(txInFlightRequest);
        assertEquals(DecisionOutcome.HUMAN_APPROVAL_REQUIRED, result.decision().outcome());
        assertEquals("TRANSACTION_IN_FLIGHT", result.decision().reasonCode());
        assertTrue(result.decision().humanApprovalRequired());
        assertNull(result.recovery());
    }

    @Test
    @DisplayName("End-to-End: Unmanaged service anomaly is suppressed")
    void unmanagedServiceIsSuppressed() {
        mockMlClient.setAnomaly(true, 0.88);

        TelemetryRequest unmanaged = new TelemetryRequest(
                "legacy-analytics", 99.0, 95.0, 50.0, 2000.0, 20.0, 100.0, null
        );

        TelemetryEvaluationResult result = watcherService.evaluateTelemetry(unmanaged);
        assertEquals(DecisionOutcome.SUPPRESSED, result.decision().outcome());
        assertEquals("SERVICE_NOT_ELIGIBLE", result.decision().reasonCode());
    }

    @TestConfiguration
    static class TestConfig {
        @Bean
        @Primary
        MockMlClient mockMlClient() {
            return new MockMlClient();
        }
    }

    static class MockMlClient implements MlAnomalyDetectorClient {
        private boolean anomaly = false;
        private double score = 0.1;

        void setAnomaly(boolean anomaly, double score) {
            this.anomaly = anomaly;
            this.score = score;
        }

        void reset() {
            this.anomaly = false;
            this.score = 0.1;
        }

        @Override
        public AnomalyResponse predict(TelemetryRequest telemetry) {
            return new AnomalyResponse(
                    telemetry.serviceName(),
                    anomaly,
                    score,
                    0.50,
                    "isolation_forest",
                    "isolation-forest-v1",
                    null
            );
        }

        @Override
        public DetectorHealthResponse health() {
            return new DetectorHealthResponse("healthy", true, "isolation_forest", "isolation-forest-v1");
        }
    }
}
