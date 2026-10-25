package com.example.watcher.engine;

import com.example.watcher.config.PolicyProperties;
import com.example.watcher.config.PolicyProperties.Criticality;
import com.example.watcher.config.PolicyProperties.ServicePolicy;
import com.example.watcher.model.AnomalyResponse;
import com.example.watcher.model.DecisionOutcome;
import com.example.watcher.model.DecisionRecord;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Deterministic Decision Engine that evaluates whether a recovery action is safe and permitted.
 *
 * <p>This component does NOT retrain the model or independently invent anomaly predictions.
 * It consumes the detector result and evaluates whether an action is permitted based on:</p>
 * <ul>
 *   <li>Service eligibility and configured recovery policy</li>
 *   <li>Anomaly persistence (requires N consecutive anomalies)</li>
 *   <li>Service criticality and statefulness</li>
 *   <li>Transaction state (unknown = unsafe)</li>
 *   <li>Cooldown and rate limits</li>
 *   <li>Incident deduplication</li>
 * </ul>
 *
 * <p>The engine is deterministic: identical inputs and configuration produce identical outputs.</p>
 */
@Component
public class DecisionEngine {

    private static final Logger logger = LoggerFactory.getLogger(DecisionEngine.class);

    private final PolicyProperties policyProperties;
    private final IncidentTracker incidentTracker;

    public DecisionEngine(PolicyProperties policyProperties, IncidentTracker incidentTracker) {
        this.policyProperties = policyProperties;
        this.incidentTracker = incidentTracker;
    }

    /**
     * Evaluate whether a recovery action should be taken for the given prediction.
     *
     * @param prediction   The anomaly detection result from the ML service
     * @param serviceName  The service identity
     * @param instanceId   Optional instance/pod identifier
     * @param transactionInFlight Whether a critical transaction is in progress (null = unknown)
     * @param detectorHealthy Whether the detector service itself is healthy
     * @return A fully populated, auditable DecisionRecord
     */
    public DecisionRecord evaluate(AnomalyResponse prediction,
                                    String serviceName,
                                    String instanceId,
                                    Boolean transactionInFlight,
                                    boolean detectorHealthy) {

        ServicePolicy policy = policyProperties.forService(serviceName);
        String policyVersion = policyProperties.policyVersion();
        List<String> safetyChecks = new ArrayList<>();
        Map<String, String> policyInputs = new LinkedHashMap<>();

        policyInputs.put("serviceName", serviceName);
        policyInputs.put("eligible", String.valueOf(policy.eligible()));
        policyInputs.put("stateless", String.valueOf(policy.stateless()));
        policyInputs.put("criticality", policy.criticality().name());
        policyInputs.put("detectorHealthy", String.valueOf(detectorHealthy));
        policyInputs.put("recoveryEnabled", String.valueOf(policyProperties.recoveryEnabled()));
        policyInputs.put("dryRun", String.valueOf(policyProperties.dryRun()));

        double score = prediction.anomalyScore() != null ? prediction.anomalyScore() : 0.0;
        double threshold = prediction.threshold() != null ? prediction.threshold() : 0.0;
        String modelVersion = prediction.modelVersion() != null ? prediction.modelVersion() : "unknown";
        boolean anomaly = prediction.anomaly() != null && prediction.anomaly();

        // Rule 1: If the detector is unhealthy or prediction data is invalid, do not act
        if (!detectorHealthy || prediction.anomaly() == null || prediction.anomalyScore() == null
                || !Double.isFinite(score)) {
            safetyChecks.add("FAIL: detector_health_or_prediction_invalid");
            return buildRecord(null, serviceName, instanceId, DecisionOutcome.UNKNOWN_OR_UNSAFE,
                    "DETECTOR_UNHEALTHY", "Detector is unhealthy or returned invalid prediction data.",
                    null, score, threshold, modelVersion, "UNHEALTHY",
                    0, false, "UNKNOWN", false, 0, policy, policyVersion,
                    safetyChecks, policyInputs);
        }

        safetyChecks.add("PASS: detector_healthy");

        // Rule 2: Normal predictions never trigger recovery
        if (!anomaly) {
            incidentTracker.resetPersistence(serviceName);
            safetyChecks.add("PASS: prediction_normal");
            return DecisionRecord.normal(serviceName, score, threshold, modelVersion, policyVersion);
        }

        // From here, the prediction is anomalous
        int persistenceCount = incidentTracker.recordAnomaly(serviceName);
        policyInputs.put("persistenceCount", String.valueOf(persistenceCount));
        policyInputs.put("requiredPersistence", String.valueOf(policy.persistenceWindow()));

        // Rule 3: Check if the service is eligible for recovery
        if (!policy.eligible()) {
            safetyChecks.add("FAIL: service_not_eligible");
            return buildRecord(null, serviceName, instanceId, DecisionOutcome.SUPPRESSED,
                    "SERVICE_NOT_ELIGIBLE",
                    "Service '" + serviceName + "' is not configured for automated recovery.",
                    null, score, threshold, modelVersion, "HEALTHY",
                    persistenceCount, false, "UNKNOWN", false, 0, policy, policyVersion,
                    safetyChecks, policyInputs);
        }
        safetyChecks.add("PASS: service_eligible");

        // Rule 4: Require anomaly persistence (one noisy sample should not trigger action)
        if (persistenceCount < policy.persistenceWindow()) {
            safetyChecks.add("OBSERVE: persistence_insufficient (" + persistenceCount + "/" + policy.persistenceWindow() + ")");
            return buildRecord(null, serviceName, instanceId, DecisionOutcome.OBSERVE,
                    "PERSISTENCE_INSUFFICIENT",
                    "Anomaly count (" + persistenceCount + ") has not reached persistence window (" + policy.persistenceWindow() + ").",
                    null, score, threshold, modelVersion, "HEALTHY",
                    persistenceCount, false, "UNKNOWN", false, 0, policy, policyVersion,
                    safetyChecks, policyInputs);
        }
        safetyChecks.add("PASS: persistence_met (" + persistenceCount + "/" + policy.persistenceWindow() + ")");

        // Rule 5: Check for duplicate/active incident
        if (incidentTracker.hasActiveIncident(serviceName)) {
            safetyChecks.add("FAIL: active_incident_exists");
            return buildRecord(incidentTracker.getActiveIncidentId(serviceName),
                    serviceName, instanceId, DecisionOutcome.SUPPRESSED,
                    "DUPLICATE_INCIDENT",
                    "A recovery incident is already active for service '" + serviceName + "'.",
                    null, score, threshold, modelVersion, "HEALTHY",
                    persistenceCount, false, "UNKNOWN", true, 0, policy, policyVersion,
                    safetyChecks, policyInputs);
        }
        safetyChecks.add("PASS: no_active_incident");

        // Rule 6: Check cooldown
        if (incidentTracker.isInCooldown(serviceName, policy.cooldown())) {
            safetyChecks.add("FAIL: cooldown_active");
            return buildRecord(null, serviceName, instanceId, DecisionOutcome.SUPPRESSED,
                    "COOLDOWN_ACTIVE",
                    "Service '" + serviceName + "' is within cooldown period (" + policy.cooldown() + ").",
                    null, score, threshold, modelVersion, "HEALTHY",
                    persistenceCount, false, "UNKNOWN", true, 0, policy, policyVersion,
                    safetyChecks, policyInputs);
        }
        safetyChecks.add("PASS: cooldown_clear");

        // Rule 7: Check rate limit
        int recentRecoveries = incidentTracker.getRecentRecoveryCount(serviceName, policyProperties.recoveryWindow());
        policyInputs.put("recentRecoveries", String.valueOf(recentRecoveries));
        if (incidentTracker.isRateLimited(serviceName, policy.maxRecoveriesPerWindow(), policyProperties.recoveryWindow())) {
            safetyChecks.add("FAIL: rate_limited (" + recentRecoveries + "/" + policy.maxRecoveriesPerWindow() + ")");
            return buildRecord(null, serviceName, instanceId, DecisionOutcome.SUPPRESSED,
                    "RATE_LIMITED",
                    "Recovery rate limit exceeded (" + recentRecoveries + "/" + policy.maxRecoveriesPerWindow() + " in " + policyProperties.recoveryWindow() + ").",
                    null, score, threshold, modelVersion, "HEALTHY",
                    persistenceCount, false, "UNKNOWN", false, recentRecoveries, policy, policyVersion,
                    safetyChecks, policyInputs);
        }
        safetyChecks.add("PASS: rate_limit_ok (" + recentRecoveries + "/" + policy.maxRecoveriesPerWindow() + ")");

        // Determine transaction state
        boolean txInFlight = transactionInFlight != null && transactionInFlight;
        boolean txUnknown = transactionInFlight == null;
        String txState = txUnknown ? "UNKNOWN" : (txInFlight ? "IN_FLIGHT" : "IDLE");
        policyInputs.put("transactionState", txState);

        // Rule 8: Transaction in flight or unknown state for critical/stateful services
        if (txInFlight) {
            safetyChecks.add("FAIL: transaction_in_flight");
            return buildRecord(null, serviceName, instanceId, DecisionOutcome.HUMAN_APPROVAL_REQUIRED,
                    "TRANSACTION_IN_FLIGHT",
                    "Critical transaction is in progress on service '" + serviceName + "'. Human approval required.",
                    selectAction(policy), score, threshold, modelVersion, "HEALTHY",
                    persistenceCount, true, txState, false, recentRecoveries, policy, policyVersion,
                    safetyChecks, policyInputs);
        }

        // Rule 9: Unknown transaction state for stateful or critical services
        if (txUnknown && (!policy.stateless() || policy.criticality() == Criticality.CRITICAL
                || policy.criticality() == Criticality.HIGH)) {
            safetyChecks.add("FAIL: transaction_state_unknown_for_critical_service");
            return buildRecord(null, serviceName, instanceId, DecisionOutcome.HUMAN_APPROVAL_REQUIRED,
                    "TRANSACTION_STATE_UNKNOWN",
                    "Transaction state is unknown for critical/stateful service '" + serviceName + "'. Human approval required.",
                    selectAction(policy), score, threshold, modelVersion, "HEALTHY",
                    persistenceCount, false, txState, false, recentRecoveries, policy, policyVersion,
                    safetyChecks, policyInputs);
        }

        // Rule 10: Critical services always require human approval
        if (policy.criticality() == Criticality.CRITICAL) {
            safetyChecks.add("REQUIRE: critical_service_needs_human_approval");
            return buildRecord(null, serviceName, instanceId, DecisionOutcome.HUMAN_APPROVAL_REQUIRED,
                    "CRITICAL_SERVICE",
                    "Service '" + serviceName + "' has CRITICAL criticality. Human approval required for any recovery action.",
                    selectAction(policy), score, threshold, modelVersion, "HEALTHY",
                    persistenceCount, false, txState, false, recentRecoveries, policy, policyVersion,
                    safetyChecks, policyInputs);
        }

        // Rule 11: No allowed actions configured
        if (policy.allowedActions().isEmpty()) {
            safetyChecks.add("FAIL: no_allowed_actions");
            return buildRecord(null, serviceName, instanceId, DecisionOutcome.SUPPRESSED,
                    "NO_ALLOWED_ACTIONS",
                    "No recovery actions are configured for service '" + serviceName + "'.",
                    null, score, threshold, modelVersion, "HEALTHY",
                    persistenceCount, false, txState, false, recentRecoveries, policy, policyVersion,
                    safetyChecks, policyInputs);
        }

        // All safety checks pass — eligible for auto-heal
        safetyChecks.add("PASS: all_safety_checks_passed");
        String action = selectAction(policy);

        return buildRecord(null, serviceName, instanceId, DecisionOutcome.AUTO_HEAL_ELIGIBLE,
                "ALL_CHECKS_PASSED",
                "Service '" + serviceName + "' is eligible for automated recovery. Proposed action: " + action,
                action, score, threshold, modelVersion, "HEALTHY",
                persistenceCount, false, txState, false, recentRecoveries, policy, policyVersion,
                safetyChecks, policyInputs);
    }

    private String selectAction(ServicePolicy policy) {
        return policy.allowedActions().isEmpty() ? null : policy.allowedActions().get(0);
    }

    private DecisionRecord buildRecord(String incidentId, String serviceName, String instanceId,
                                        DecisionOutcome outcome, String reasonCode, String explanation,
                                        String proposedAction, double score, double threshold,
                                        String modelVersion, String detectorStatus,
                                        int persistenceCount, boolean txInFlight, String txState,
                                        boolean cooldownActive, int recentRecoveries,
                                        ServicePolicy policy, String policyVersion,
                                        List<String> safetyChecks, Map<String, String> policyInputs) {
        DecisionRecord record = new DecisionRecord(
                incidentId, serviceName, instanceId, outcome,
                reasonCode, explanation, proposedAction,
                score, threshold, modelVersion, detectorStatus,
                persistenceCount, txInFlight, txState,
                cooldownActive, recentRecoveries,
                policy.maxRecoveriesPerWindow(),
                policyProperties.recoveryEnabled(), policyProperties.dryRun(),
                outcome == DecisionOutcome.HUMAN_APPROVAL_REQUIRED,
                safetyChecks, policyInputs, policyVersion, Instant.now()
        );
        incidentTracker.recordDecision(record);
        return record;
    }
}
