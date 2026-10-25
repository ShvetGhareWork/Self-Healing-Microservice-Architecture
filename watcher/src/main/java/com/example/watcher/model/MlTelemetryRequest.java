package com.example.watcher.model;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.OffsetDateTime;

public record MlTelemetryRequest(
        @JsonProperty("service_name") String serviceName,
        @JsonProperty("cpu_usage") Double cpuUsage,
        @JsonProperty("memory_usage") Double memoryUsage,
        @JsonProperty("request_rate") Double requestRate,
        @JsonProperty("latency_ms") Double latencyMs,
        @JsonProperty("error_rate") Double errorRate,
        @JsonProperty("kafka_lag") Double kafkaLag,
        @JsonProperty("timestamp") OffsetDateTime timestamp
) {

    public static MlTelemetryRequest from(TelemetryRequest telemetry) {
        return new MlTelemetryRequest(
                telemetry.serviceName(),
                telemetry.cpuUsage(),
                telemetry.memoryUsage(),
                telemetry.requestRate(),
                telemetry.latencyMs(),
                telemetry.errorRate(),
                telemetry.kafkaLag(),
                telemetry.timestamp());
    }
}