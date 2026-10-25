package com.example.watcher.engine;

import com.example.watcher.config.PolicyProperties;
import com.example.watcher.model.DecisionOutcome;
import com.example.watcher.model.DecisionRecord;
import com.example.watcher.model.RecoveryResult;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Executes approved recovery actions or performs dry-run simulations.
 *
 * <p>Key safety guarantees:</p>
 * <ul>
 *   <li>Dry-run mode is active by default (no unintended infrastructure changes).</li>
 *   <li>Only decisions with outcome {@link DecisionOutcome#AUTO_HEAL_ELIGIBLE} can execute automatically.</li>
 *   <li>Every execution or dry-run is recorded in an audit trail.</li>
 *   <li>Active incidents are closed upon completion to trigger cooldown and rate limit tracking.</li>
 * </ul>
 */
@Component
public class RecoveryExecutor {

    private static final Logger logger = LoggerFactory.getLogger(RecoveryExecutor.class);

    private final PolicyProperties policyProperties;
    private final IncidentTracker incidentTracker;
    private final ActionHandler actionHandler;
    private final List<RecoveryResult> executionAuditLog = new CopyOnWriteArrayList<>();

    public RecoveryExecutor(PolicyProperties policyProperties,
                            IncidentTracker incidentTracker,
                            ActionHandler actionHandler) {
        this.policyProperties = policyProperties;
        this.incidentTracker = incidentTracker;
        this.actionHandler = actionHandler;
    }

    /**
     * Execute recovery based on a DecisionRecord.
     *
     * @param decision The evaluated decision
     * @return Result of the execution attempt
     */
    public RecoveryResult execute(DecisionRecord decision) {
        if (decision.outcome() != DecisionOutcome.AUTO_HEAL_ELIGIBLE) {
            RecoveryResult skipped = RecoveryResult.skipped(decision.serviceName(),
                    "Decision outcome is " + decision.outcome());
            recordExecution(skipped);
            return skipped;
        }

        String serviceName = decision.serviceName();
        String action = decision.proposedAction();
        String executionId = UUID.randomUUID().toString().substring(0, 8);
        String incidentId = incidentTracker.beginIncident(serviceName);

        boolean dryRun = policyProperties.dryRun() || !policyProperties.recoveryEnabled();

        if (dryRun) {
            logger.warn("[DRY-RUN] Recovery planned but NOT executed: service={} action={} incidentId={} executionId={}",
                    serviceName, action, incidentId, executionId);
            RecoveryResult result = new RecoveryResult(
                    executionId, incidentId, serviceName, action,
                    true, true, true,
                    "DRY RUN: Action '" + action + "' simulated successfully for service '" + serviceName + "'.",
                    Instant.now()
            );
            incidentTracker.completeIncident(serviceName);
            recordExecution(result);
            return result;
        }

        logger.info("Executing recovery: service={} action={} incidentId={} executionId={}",
                serviceName, action, incidentId, executionId);
        boolean success;
        String message;
        try {
            success = actionHandler.execute(action, serviceName, decision.instanceId());
            message = success
                    ? "Successfully executed " + action + " on service " + serviceName
                    : "Execution failed for action " + action + " on service " + serviceName;
        } catch (Exception e) {
            logger.error("Exception during recovery execution: service={} action={}", serviceName, action, e);
            success = false;
            message = "Execution failed with exception: " + e.getMessage();
        } finally {
            incidentTracker.completeIncident(serviceName);
        }

        RecoveryResult result = new RecoveryResult(
                executionId, incidentId, serviceName, action,
                true, false, success, message, Instant.now()
        );
        recordExecution(result);
        return result;
    }

    /**
     * Manually execute an action for a decision that required human approval.
     */
    public RecoveryResult executeApproved(String serviceName, String action, String operator) {
        String executionId = UUID.randomUUID().toString().substring(0, 8);
        String incidentId = incidentTracker.beginIncident(serviceName);
        boolean dryRun = policyProperties.dryRun() || !policyProperties.recoveryEnabled();

        logger.info("Manual recovery initiated by operator={}: service={} action={} executionId={}",
                operator, serviceName, action, executionId);

        if (dryRun) {
            RecoveryResult result = new RecoveryResult(
                    executionId, incidentId, serviceName, action,
                    true, true, true,
                    "DRY RUN (approved by " + operator + "): Action '" + action + "' simulated for service '" + serviceName + "'.",
                    Instant.now()
            );
            incidentTracker.completeIncident(serviceName);
            recordExecution(result);
            return result;
        }

        boolean success;
        String message;
        try {
            success = actionHandler.execute(action, serviceName, null);
            message = "Manual action " + action + " (approved by " + operator + ") executed: success=" + success;
        } catch (Exception e) {
            success = false;
            message = "Manual execution failed: " + e.getMessage();
        } finally {
            incidentTracker.completeIncident(serviceName);
        }

        RecoveryResult result = new RecoveryResult(
                executionId, incidentId, serviceName, action,
                true, false, success, message, Instant.now()
        );
        recordExecution(result);
        return result;
    }

    private void recordExecution(RecoveryResult result) {
        executionAuditLog.add(result);
    }

    public List<RecoveryResult> getExecutionAuditLog() {
        return List.copyOf(executionAuditLog);
    }
}
