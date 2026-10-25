package com.example.watcher.model;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.OffsetDateTime;

public record TelemetryRequest(
        @NotBlank String serviceName,
        @NotNull @DecimalMin("0.0") @DecimalMax("100.0") Double cpuUsage,
        @NotNull @DecimalMin("0.0") @DecimalMax("100.0") Double memoryUsage,
        @NotNull @DecimalMin("0.0") Double requestRate,
        @NotNull @DecimalMin("0.0") Double latencyMs,
        @NotNull @DecimalMin("0.0") @DecimalMax("100.0") Double errorRate,
        @NotNull @DecimalMin("0.0") Double kafkaLag,
        OffsetDateTime timestamp,
        String instanceId,
        Boolean transactionInFlight
) {
    public TelemetryRequest(String serviceName, Double cpuUsage, Double memoryUsage,
                            Double requestRate, Double latencyMs, Double errorRate,
                            Double kafkaLag, OffsetDateTime timestamp) {
        this(serviceName, cpuUsage, memoryUsage, requestRate, latencyMs, errorRate, kafkaLag, timestamp, null, null);
    }
}