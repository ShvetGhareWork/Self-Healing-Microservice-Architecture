package com.example.watcher.engine;

import com.example.watcher.model.DecisionRecord;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Tracks anomaly incidents per service to support:
 * <ul>
 *   <li>Anomaly persistence counting (must persist N samples before action)</li>
 *   <li>Cooldown enforcement (minimum time between recovery attempts)</li>
 *   <li>Rate limiting (maximum recoveries within a time window)</li>
 *   <li>Incident deduplication (no overlapping recovery for same service)</li>
 *   <li>Audit trail for all decisions</li>
 * </ul>
 */
@Component
public class IncidentTracker {

    private static final Logger logger = LoggerFactory.getLogger(IncidentTracker.class);

    /** Consecutive anomaly count per service. Reset when a normal prediction arrives. */
    private final Map<String, Integer> anomalyPersistence = new ConcurrentHashMap<>();

    /** Timestamp of the last recovery attempt per service. */
    private final Map<String, Instant> lastRecoveryTime = new ConcurrentHashMap<>();

    /** Count of recoveries within the current window per service. */
    private final Map<String, List<Instant>> recoveryHistory = new ConcurrentHashMap<>();

    /** Services currently undergoing recovery (prevents overlapping). */
    private final Map<String, String> activeIncidents = new ConcurrentHashMap<>();

    /** Ordered audit log of all decisions. */
    private final List<DecisionRecord> auditLog = new CopyOnWriteArrayList<>();

    /**
     * Record an anomaly detection for persistence counting.
     * Returns the current consecutive anomaly count after incrementing.
     */
    public int recordAnomaly(String serviceName) {
        return anomalyPersistence.merge(serviceName, 1, Integer::sum);
    }

    /**
     * Reset anomaly persistence for a service (called on normal prediction).
     */
    public void resetPersistence(String serviceName) {
        anomalyPersistence.remove(serviceName);
    }

    /**
     * Get the current consecutive anomaly count for a service.
     */
    public int getPersistenceCount(String serviceName) {
        return anomalyPersistence.getOrDefault(serviceName, 0);
    }

    /**
     * Check whether a service is in cooldown (too recent recovery).
     */
    public boolean isInCooldown(String serviceName, Duration cooldown) {
        Instant lastRecovery = lastRecoveryTime.get(serviceName);
        if (lastRecovery == null) {
            return false;
        }
        return Instant.now().isBefore(lastRecovery.plus(cooldown));
    }

    /**
     * Check whether recovery rate limit has been exceeded within a window.
     */
    public boolean isRateLimited(String serviceName, int maxRecoveries, Duration window) {
        List<Instant> history = recoveryHistory.get(serviceName);
        if (history == null) {
            return false;
        }
        Instant windowStart = Instant.now().minus(window);
        long recentCount = history.stream()
                .filter(t -> t.isAfter(windowStart))
                .count();
        return recentCount >= maxRecoveries;
    }

    /**
     * Get the count of recent recoveries within a window.
     */
    public int getRecentRecoveryCount(String serviceName, Duration window) {
        List<Instant> history = recoveryHistory.get(serviceName);
        if (history == null) {
            return 0;
        }
        Instant windowStart = Instant.now().minus(window);
        return (int) history.stream()
                .filter(t -> t.isAfter(windowStart))
                .count();
    }

    /**
     * Check if there's already an active recovery incident for a service.
     */
    public boolean hasActiveIncident(String serviceName) {
        return activeIncidents.containsKey(serviceName);
    }

    /**
     * Begin a new recovery incident. Returns the incident ID.
     * Returns null if there's already an active incident.
     */
    public String beginIncident(String serviceName) {
        String incidentId = UUID.randomUUID().toString().substring(0, 8);
        String existing = activeIncidents.putIfAbsent(serviceName, incidentId);
        if (existing != null) {
            logger.warn("Incident already active for service={} incidentId={}", serviceName, existing);
            return null;
        }
        logger.info("Opened incident {} for service={}", incidentId, serviceName);
        return incidentId;
    }

    /**
     * Complete an incident and record the recovery attempt timestamp.
     */
    public void completeIncident(String serviceName) {
        String incidentId = activeIncidents.remove(serviceName);
        if (incidentId != null) {
            lastRecoveryTime.put(serviceName, Instant.now());
            recoveryHistory.computeIfAbsent(serviceName, k -> new CopyOnWriteArrayList<>())
                    .add(Instant.now());
            anomalyPersistence.remove(serviceName);
            logger.info("Closed incident {} for service={}", incidentId, serviceName);
        }
    }

    /**
     * Get the active incident ID for a service, if any.
     */
    public String getActiveIncidentId(String serviceName) {
        return activeIncidents.get(serviceName);
    }

    /**
     * Append a decision record to the audit log.
     */
    public void recordDecision(DecisionRecord record) {
        auditLog.add(record);
        logger.info("Decision recorded: service={} outcome={} reason={} incidentId={}",
                record.serviceName(), record.outcome(), record.reasonCode(), record.incidentId());
    }

    /**
     * Get all recorded decisions (for API/testing).
     */
    public List<DecisionRecord> getAuditLog() {
        return List.copyOf(auditLog);
    }

    /**
     * Get the most recent decisions (limited).
     */
    public List<DecisionRecord> getRecentDecisions(int limit) {
        int size = auditLog.size();
        int from = Math.max(0, size - limit);
        return List.copyOf(auditLog.subList(from, size));
    }
}
