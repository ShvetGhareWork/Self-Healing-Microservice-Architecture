package com.example.watcher.config;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * YAML-driven service policy configuration for the Decision Engine.
 * Each service can have its own recovery policy, criticality level, and allowlisted actions.
 *
 * <p>Configuration prefix: {@code watcher.policy}</p>
 *
 * <p>Example:
 * <pre>
 * watcher:
 *   policy:
 *     policy-version: "v1.0"
 *     default-persistence-window: 3
 *     default-cooldown: 5m
 *     default-max-recoveries-per-window: 3
 *     recovery-window: 30m
 *     recovery-enabled: false
 *     dry-run: true
 *     services:
 *       patient-service:
 *         eligible: true
 *         stateless: true
 *         criticality: STANDARD
 *         allowed-actions:
 *           - DELETE_POD
 *         persistence-window: 3
 *         cooldown: 5m
 *         max-recoveries-per-window: 3
 * </pre>
 */
@ConfigurationProperties(prefix = "watcher.policy")
public record PolicyProperties(
        String policyVersion,
        int defaultPersistenceWindow,
        Duration defaultCooldown,
        int defaultMaxRecoveriesPerWindow,
        Duration recoveryWindow,
        boolean recoveryEnabled,
        boolean dryRun,
        Map<String, ServicePolicy> services
) {

    public PolicyProperties {
        if (policyVersion == null) policyVersion = "v1.0";
        if (defaultPersistenceWindow <= 0) defaultPersistenceWindow = 3;
        if (defaultCooldown == null) defaultCooldown = Duration.ofMinutes(5);
        if (defaultMaxRecoveriesPerWindow <= 0) defaultMaxRecoveriesPerWindow = 3;
        if (recoveryWindow == null) recoveryWindow = Duration.ofMinutes(30);
        if (services == null) services = Map.of();
    }

    /**
     * Get the policy for a specific service, falling back to defaults.
     */
    public ServicePolicy forService(String serviceName) {
        ServicePolicy specific = services.get(serviceName);
        if (specific != null) {
            return specific;
        }
        return new ServicePolicy(
                false, true, Criticality.STANDARD,
                List.of(), defaultPersistenceWindow,
                defaultCooldown, defaultMaxRecoveriesPerWindow
        );
    }

    public enum Criticality {
        LOW, STANDARD, HIGH, CRITICAL
    }

    public record ServicePolicy(
            boolean eligible,
            boolean stateless,
            Criticality criticality,
            List<String> allowedActions,
            int persistenceWindow,
            Duration cooldown,
            int maxRecoveriesPerWindow
    ) {
        public ServicePolicy {
            if (criticality == null) criticality = Criticality.STANDARD;
            if (allowedActions == null) allowedActions = List.of();
            if (persistenceWindow <= 0) persistenceWindow = 3;
            if (cooldown == null) cooldown = Duration.ofMinutes(5);
            if (maxRecoveriesPerWindow <= 0) maxRecoveriesPerWindow = 3;
        }
    }
}
