package com.example.watcher.model;

import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * Composite result from the complete telemetry analysis pipeline:
 * ML anomaly prediction + Decision Engine evaluation + Recovery Executor action.
 */
public record TelemetryEvaluationResult(
        @JsonProperty("prediction") AnomalyResponse prediction,
        @JsonProperty("decision") DecisionRecord decision,
        @JsonProperty("recovery") RecoveryResult recovery
) {
}
