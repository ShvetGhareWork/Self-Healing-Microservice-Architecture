package com.example.watcher.model;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.OffsetDateTime;

public record AnomalyResponse(
        @JsonProperty("service_name") String serviceName,
        @JsonProperty("anomaly") Boolean anomaly,
        @JsonProperty("anomaly_score") Double anomalyScore,
        @JsonProperty("threshold") Double threshold,
        @JsonProperty("detector") String detector,
        @JsonProperty("model_version") String modelVersion,
        @JsonProperty("timestamp") OffsetDateTime timestamp
) {
    public AnomalyResponse(String serviceName, Boolean anomaly, Double anomalyScore,
                           String detector, String modelVersion, OffsetDateTime timestamp) {
        this(serviceName, anomaly, anomalyScore, null, detector, modelVersion, timestamp);
    }
}