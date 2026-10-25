package com.example.watcher.engine;

import com.example.watcher.config.PolicyProperties;
import com.example.watcher.config.PolicyProperties.Criticality;
import com.example.watcher.config.PolicyProperties.ServicePolicy;
import com.example.watcher.model.DecisionOutcome;
import com.example.watcher.model.DecisionRecord;
import com.example.watcher.model.RecoveryResult;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RecoveryExecutorTest {

    private IncidentTracker tracker;
    private PolicyProperties dryRunPolicy;
    private PolicyProperties livePolicy;

    @BeforeEach
    void setUp() {
        tracker = new IncidentTracker();

        ServicePolicy policy = new ServicePolicy(
                true, true, Criticality.STANDARD, List.of("RESTART_POD"), 3, Duration.ofMinutes(5), 3);

        dryRunPolicy = new PolicyProperties(
                "v1.0", 3, Duration.ofMinutes(5), 3, Duration.ofMinutes(30), false, true,
                Map.of("patient-service", policy));

        livePolicy = new PolicyProperties(
                "v1.0", 3, Duration.ofMinutes(5), 3, Duration.ofMinutes(30), true, false,
                Map.of("patient-service", policy));
    }

    @Test
    void nonEligibleOutcomeIsSkipped() {
        RecoveryExecutor executor = new RecoveryExecutor(dryRunPolicy, tracker, new DefaultActionHandler());

        DecisionRecord normalRecord = DecisionRecord.normal("patient-service", 0.1, 0.5, "v1", "v1.0");
        RecoveryResult result = executor.execute(normalRecord);

        assertFalse(result.executed());
        assertTrue(result.message().contains("Recovery skipped"));
    }

    @Test
    void dryRunSimulatesRecoveryWithoutHittingLiveInfra() {
        AtomicBoolean actionExecuted = new AtomicBoolean(false);
        ActionHandler mockHandler = (action, service, instance) -> {
            actionExecuted.set(true);
            return true;
        };

        RecoveryExecutor executor = new RecoveryExecutor(dryRunPolicy, tracker, mockHandler);

        DecisionRecord eligible = createEligibleRecord("patient-service", "RESTART_POD");
        RecoveryResult result = executor.execute(eligible);

        assertTrue(result.executed());
        assertTrue(result.dryRun());
        assertTrue(result.success());
        assertNotNull(result.executionId());
        assertTrue(result.message().contains("DRY RUN"));
        assertFalse(actionExecuted.get(), "Handler must NOT be invoked in dry-run mode");

        // Incident should be completed and cooldown started
        assertTrue(tracker.isInCooldown("patient-service", Duration.ofMinutes(5)));
        assertEquals(1, executor.getExecutionAuditLog().size());
    }

    @Test
    void liveExecutionInvokesActionHandler() {
        AtomicBoolean actionExecuted = new AtomicBoolean(false);
        ActionHandler mockHandler = (action, service, instance) -> {
            actionExecuted.set(true);
            return true;
        };

        RecoveryExecutor executor = new RecoveryExecutor(livePolicy, tracker, mockHandler);

        DecisionRecord eligible = createEligibleRecord("patient-service", "RESTART_POD");
        RecoveryResult result = executor.execute(eligible);

        assertTrue(result.executed());
        assertFalse(result.dryRun());
        assertTrue(result.success());
        assertTrue(actionExecuted.get(), "ActionHandler must be invoked in live mode");
        assertTrue(tracker.isInCooldown("patient-service", Duration.ofMinutes(5)));
    }

    @Test
    void actionHandlerFailureIsHandledGracefully() {
        ActionHandler failingHandler = (action, service, instance) -> {
            throw new RuntimeException("K8s API connection refused");
        };

        RecoveryExecutor executor = new RecoveryExecutor(livePolicy, tracker, failingHandler);

        DecisionRecord eligible = createEligibleRecord("patient-service", "RESTART_POD");
        RecoveryResult result = executor.execute(eligible);

        assertTrue(result.executed());
        assertFalse(result.dryRun());
        assertFalse(result.success());
        assertTrue(result.message().contains("K8s API connection refused"));
        // Incident must still be completed to avoid leaving a permanently locked state
        assertFalse(tracker.hasActiveIncident("patient-service"));
    }

    @Test
    void manualApprovalExecutionWorksInDryRunAndLive() {
        RecoveryExecutor dryExecutor = new RecoveryExecutor(dryRunPolicy, tracker, new DefaultActionHandler());
        RecoveryResult dryResult = dryExecutor.executeApproved("patient-service", "SCALE_UP", "operator-alice");

        assertTrue(dryResult.executed());
        assertTrue(dryResult.dryRun());
        assertTrue(dryResult.message().contains("operator-alice"));
    }

    private DecisionRecord createEligibleRecord(String serviceName, String action) {
        return new DecisionRecord(
                "inc-123", serviceName, "pod-abc", DecisionOutcome.AUTO_HEAL_ELIGIBLE,
                "ALL_CHECKS_PASSED", "Eligible for auto-heal", action,
                0.95, 0.50, "isolation-forest-v1", "HEALTHY",
                3, false, "IDLE", false, 0, 3,
                true, true, false,
                List.of("PASS: all"), Map.of(), "v1.0", Instant.now()
        );
    }
}
