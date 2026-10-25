package com.example.watcher.model;

import java.time.Instant;

/**
 * Result of a recovery execution attempt (real or dry-run).
 */
public record RecoveryResult(
        String executionId,
        String incidentId,
        String serviceName,
        String action,
        boolean executed,
        boolean dryRun,
        boolean success,
        String message,
        Instant timestamp
) {

    public static RecoveryResult skipped(String serviceName, String reason) {
        return new RecoveryResult(
                null, null, serviceName, null,
                false, true, true,
                "Recovery skipped: " + reason,
                Instant.now()
        );
    }
}
