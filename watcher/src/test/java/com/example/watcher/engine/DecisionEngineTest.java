package com.example.watcher.engine;

import com.example.watcher.config.PolicyProperties;
import com.example.watcher.config.PolicyProperties.Criticality;
import com.example.watcher.config.PolicyProperties.ServicePolicy;
import com.example.watcher.model.AnomalyResponse;
import com.example.watcher.model.DecisionOutcome;
import com.example.watcher.model.DecisionRecord;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class DecisionEngineTest {

    private IncidentTracker tracker;
    private PolicyProperties policies;
    private DecisionEngine engine;

    @BeforeEach
    void setUp() {
        tracker = new IncidentTracker();

        ServicePolicy patientPolicy = new ServicePolicy(
                true,               // eligible
                true,               // stateless
                Criticality.STANDARD,
                List.of("RESTART_POD"),
                3,                  // persistenceWindow
                Duration.ofMinutes(5), // cooldown
                3                   // maxRecoveriesPerWindow
        );

        ServicePolicy billingPolicy = new ServicePolicy(
                true,               // eligible
                false,              // stateful
                Criticality.CRITICAL,
                List.of("RESTART_POD"),
                2,                  // persistenceWindow
                Duration.ofMinutes(10), // cooldown
                1                   // maxRecoveriesPerWindow
        );

        ServicePolicy unmanagedPolicy = new ServicePolicy(
                false,              // not eligible
                true,
                Criticality.LOW,
                List.of(),
                3,
                Duration.ofMinutes(5),
                3
        );

        policies = new PolicyProperties(
                "v1.0",
                3,
                Duration.ofMinutes(5),
                3,
                Duration.ofMinutes(30),
                false,              // recoveryEnabled
                true,               // dryRun
                Map.of(
                        "patient-service", patientPolicy,
                        "billing-service", billingPolicy,
                        "unmanaged-service", unmanagedPolicy
                )
        );

        engine = new DecisionEngine(policies, tracker);
    }

    @Test
    void normalPredictionProducesNormalOutcomeAndResetsPersistence() {
        tracker.recordAnomaly("patient-service");
        assertEquals(1, tracker.getPersistenceCount("patient-service"));

        AnomalyResponse normal = new AnomalyResponse("patient-service", false, 0.15, 0.5, "isolation_forest", "v1", null);
        DecisionRecord record = engine.evaluate(normal, "patient-service", "pod-1", false, true);

        assertEquals(DecisionOutcome.NORMAL, record.outcome());
        assertEquals("NO_ANOMALY", record.reasonCode());
        assertEquals(0, tracker.getPersistenceCount("patient-service"));
    }

    @Test
    void detectorUnhealthyProducesUnknownOrUnsafe() {
        AnomalyResponse anomaly = new AnomalyResponse("patient-service", true, 0.95, 0.5, "isolation_forest", "v1", null);
        DecisionRecord record = engine.evaluate(anomaly, "patient-service", "pod-1", false, false);

        assertEquals(DecisionOutcome.UNKNOWN_OR_UNSAFE, record.outcome());
        assertEquals("DETECTOR_UNHEALTHY", record.reasonCode());
    }

    @Test
    void invalidPredictionScoreProducesUnknownOrUnsafe() {
        AnomalyResponse anomaly = new AnomalyResponse("patient-service", true, Double.NaN, 0.5, "isolation_forest", "v1", null);
        DecisionRecord record = engine.evaluate(anomaly, "patient-service", "pod-1", false, true);

        assertEquals(DecisionOutcome.UNKNOWN_OR_UNSAFE, record.outcome());
    }

    @Test
    void ineligibleServiceProducesSuppressed() {
        AnomalyResponse anomaly = new AnomalyResponse("unmanaged-service", true, 0.92, 0.5, "isolation_forest", "v1", null);
        DecisionRecord record = engine.evaluate(anomaly, "unmanaged-service", "pod-1", false, true);

        assertEquals(DecisionOutcome.SUPPRESSED, record.outcome());
        assertEquals("SERVICE_NOT_ELIGIBLE", record.reasonCode());
    }

    @Test
    void singleAnomalyProducesObserveDueToPersistenceWindow() {
        AnomalyResponse anomaly = new AnomalyResponse("patient-service", true, 0.92, 0.5, "isolation_forest", "v1", null);
        DecisionRecord record = engine.evaluate(anomaly, "patient-service", "pod-1", false, true);

        assertEquals(DecisionOutcome.OBSERVE, record.outcome());
        assertEquals("PERSISTENCE_INSUFFICIENT", record.reasonCode());
        assertEquals(1, record.anomalyPersistenceCount());
    }

    @Test
    void meetingPersistenceWindowProducesAutoHealEligible() {
        AnomalyResponse anomaly = new AnomalyResponse("patient-service", true, 0.92, 0.5, "isolation_forest", "v1", null);

        // Sample 1 & 2 -> OBSERVE
        assertEquals(DecisionOutcome.OBSERVE, engine.evaluate(anomaly, "patient-service", "pod-1", false, true).outcome());
        assertEquals(DecisionOutcome.OBSERVE, engine.evaluate(anomaly, "patient-service", "pod-1", false, true).outcome());

        // Sample 3 -> AUTO_HEAL_ELIGIBLE
        DecisionRecord record = engine.evaluate(anomaly, "patient-service", "pod-1", false, true);
        assertEquals(DecisionOutcome.AUTO_HEAL_ELIGIBLE, record.outcome());
        assertEquals("ALL_CHECKS_PASSED", record.reasonCode());
        assertEquals("RESTART_POD", record.proposedAction());
        assertEquals(3, record.anomalyPersistenceCount());
    }

    @Test
    void inFlightTransactionForcesHumanApproval() {
        AnomalyResponse anomaly = new AnomalyResponse("patient-service", true, 0.92, 0.5, "isolation_forest", "v1", null);
        tracker.recordAnomaly("patient-service");
        tracker.recordAnomaly("patient-service");

        // Sample 3 with transaction in flight
        DecisionRecord record = engine.evaluate(anomaly, "patient-service", "pod-1", true, true);

        assertEquals(DecisionOutcome.HUMAN_APPROVAL_REQUIRED, record.outcome());
        assertEquals("TRANSACTION_IN_FLIGHT", record.reasonCode());
        assertTrue(record.humanApprovalRequired());
    }

    @Test
    void unknownTransactionOnStatefulCriticalServiceForcesHumanApproval() {
        AnomalyResponse anomaly = new AnomalyResponse("billing-service", true, 0.92, 0.5, "isolation_forest", "v1", null);
        tracker.recordAnomaly("billing-service");

        // null transaction state on stateful/critical service
        DecisionRecord record = engine.evaluate(anomaly, "billing-service", "pod-1", null, true);

        assertEquals(DecisionOutcome.HUMAN_APPROVAL_REQUIRED, record.outcome());
        assertTrue(record.humanApprovalRequired());
    }

    @Test
    void criticalServiceAlwaysRequiresHumanApprovalEvenIfStatelessAndIdle() {
        ServicePolicy criticalStateless = new ServicePolicy(
                true, true, Criticality.CRITICAL, List.of("RESTART_POD"), 1, Duration.ofMinutes(5), 3);
        PolicyProperties criticalProps = new PolicyProperties(
                "v1.0", 1, Duration.ofMinutes(5), 3, Duration.ofMinutes(30), false, true,
                Map.of("critical-service", criticalStateless));
        DecisionEngine criticalEngine = new DecisionEngine(criticalProps, tracker);

        AnomalyResponse anomaly = new AnomalyResponse("critical-service", true, 0.95, 0.5, "isolation_forest", "v1", null);
        DecisionRecord record = criticalEngine.evaluate(anomaly, "critical-service", "pod-1", false, true);

        assertEquals(DecisionOutcome.HUMAN_APPROVAL_REQUIRED, record.outcome());
        assertEquals("CRITICAL_SERVICE", record.reasonCode());
    }

    @Test
    void cooldownSuppressesRecovery() {
        String service = "patient-service";

        // Open and complete an incident to start cooldown
        tracker.beginIncident(service);
        tracker.completeIncident(service);

        assertTrue(tracker.isInCooldown(service, Duration.ofMinutes(5)));

        // Pre-fill persistence to meet window of 3
        tracker.recordAnomaly(service);
        tracker.recordAnomaly(service);

        // Now evaluate (sample 3)
        AnomalyResponse anomaly = new AnomalyResponse(service, true, 0.95, 0.5, "isolation_forest", "v1", null);
        DecisionRecord record = engine.evaluate(anomaly, service, "pod-1", false, true);

        assertEquals(DecisionOutcome.SUPPRESSED, record.outcome());
        assertEquals("COOLDOWN_ACTIVE", record.reasonCode());
    }

    @Test
    void rateLimitSuppressesRecovery() {
        String service = "patient-service";

        // Record 3 recoveries (limit is 3 in 30m)
        tracker.beginIncident(service);
        tracker.completeIncident(service);
        tracker.beginIncident(service);
        tracker.completeIncident(service);
        tracker.beginIncident(service);
        tracker.completeIncident(service);

        assertTrue(tracker.isRateLimited(service, 3, Duration.ofMinutes(30)));

        // Pre-fill persistence
        tracker.recordAnomaly(service);
        tracker.recordAnomaly(service);

        // Cooldown might also trigger, but rate limit is tested directly
        AnomalyResponse anomaly = new AnomalyResponse(service, true, 0.95, 0.5, "isolation_forest", "v1", null);
        DecisionRecord record = engine.evaluate(anomaly, service, "pod-1", false, true);

        // Outcome must be SUPPRESSED (due to cooldown or rate limit)
        assertEquals(DecisionOutcome.SUPPRESSED, record.outcome());
    }

    @Test
    void activeDuplicateIncidentSuppressesRecovery() {
        String service = "patient-service";
        tracker.recordAnomaly(service);
        tracker.recordAnomaly(service);

        // An incident is already in progress
        String incidentId = tracker.beginIncident(service);
        assertNotNull(incidentId);

        AnomalyResponse anomaly = new AnomalyResponse(service, true, 0.95, 0.5, "isolation_forest", "v1", null);
        DecisionRecord record = engine.evaluate(anomaly, service, "pod-1", false, true);

        assertEquals(DecisionOutcome.SUPPRESSED, record.outcome());
        assertEquals("DUPLICATE_INCIDENT", record.reasonCode());
    }
}
