package com.example.watcher.model;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Immutable record capturing every decision made by the Decision Engine.
 * This serves as the auditable record for dry-run mode and real recovery.
 */
public record DecisionRecord(
        String incidentId,
        String serviceName,
        String instanceId,
        DecisionOutcome outcome,
        String reasonCode,
        String explanation,
        String proposedAction,
        double anomalyScore,
        double threshold,
        String modelVersion,
        String detectorStatus,
        int anomalyPersistenceCount,
        boolean transactionInFlight,
        String transactionState,
        boolean cooldownActive,
        int recentRecoveryCount,
        int maxRecoveriesPerWindow,
        boolean recoveryEnabled,
        boolean dryRun,
        boolean humanApprovalRequired,
        List<String> safetyCheckResults,
        Map<String, String> policyInputs,
        String policyVersion,
        Instant timestamp
) {

    /**
     * Convenience factory for a NORMAL outcome with minimal details.
     */
    public static DecisionRecord normal(String serviceName, double score, double threshold,
                                         String modelVersion, String policyVersion) {
        return new DecisionRecord(
                null, serviceName, null, DecisionOutcome.NORMAL,
                "NO_ANOMALY", "Prediction is normal; no action required.",
                null, score, threshold, modelVersion, "HEALTHY",
                0, false, "UNKNOWN", false, 0, 0,
                false, true, false, List.of(), Map.of(),
                policyVersion, Instant.now()
        );
    }
}
