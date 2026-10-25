package com.example.watcher.service;

import com.example.watcher.client.MlAnomalyDetectorClient;
import com.example.watcher.config.PolicyProperties;
import com.example.watcher.engine.DecisionEngine;
import com.example.watcher.engine.IncidentTracker;
import com.example.watcher.engine.RecoveryExecutor;
import com.example.watcher.exception.MlDetectorException;
import com.example.watcher.model.AnomalyResponse;
import com.example.watcher.model.DecisionOutcome;
import com.example.watcher.model.DecisionRecord;
import com.example.watcher.model.DetectorHealthResponse;
import com.example.watcher.model.RecoveryResult;
import com.example.watcher.model.TelemetryEvaluationResult;
import com.example.watcher.model.TelemetryRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class WatcherService {

    private static final Logger logger = LoggerFactory.getLogger(WatcherService.class);

    private final MlAnomalyDetectorClient detectorClient;
    private final DecisionEngine decisionEngine;
    private final RecoveryExecutor recoveryExecutor;
    private final IncidentTracker incidentTracker;
    private final PolicyProperties policyProperties;

    @Autowired
    public WatcherService(MlAnomalyDetectorClient detectorClient,
                          DecisionEngine decisionEngine,
                          RecoveryExecutor recoveryExecutor,
                          IncidentTracker incidentTracker,
                          PolicyProperties policyProperties) {
        this.detectorClient = detectorClient;
        this.decisionEngine = decisionEngine;
        this.recoveryExecutor = recoveryExecutor;
        this.incidentTracker = incidentTracker;
        this.policyProperties = policyProperties;
    }

    public WatcherService(MlAnomalyDetectorClient detectorClient) {
        this(detectorClient, null, null, null, null);
    }

    /**
     * Standard detectAnomaly endpoint: delegates to detector and triggers downstream evaluation.
     */
    public AnomalyResponse detectAnomaly(TelemetryRequest telemetry) {
        logger.debug("Requesting anomaly prediction for service {}", telemetry.serviceName());
        AnomalyResponse response = detectorClient.predict(telemetry);
        logger.info("Prediction for service {}: anomaly={}, score={}, threshold={}, detector={}, modelVersion={}",
                response.serviceName(), response.anomaly(), response.anomalyScore(),
                response.threshold(), response.detector(), response.modelVersion());

        // Process through decision engine and recovery executor if configured
        if (decisionEngine != null) {
            DecisionRecord decision = decisionEngine.evaluate(
                    response,
                    telemetry.serviceName(),
                    telemetry.instanceId(),
                    telemetry.transactionInFlight(),
                    true
            );
            if (recoveryExecutor != null && decision.outcome() == DecisionOutcome.AUTO_HEAL_ELIGIBLE) {
                recoveryExecutor.execute(decision);
            }
        }
        return response;
    }

    /**
     * Complete pipeline evaluation: prediction + decision record + recovery result.
     * Gracefully handles detector outages without crashing: evaluates to UNKNOWN_OR_UNSAFE.
     */
    public TelemetryEvaluationResult evaluateTelemetry(TelemetryRequest telemetry) {
        logger.info("Evaluating telemetry for service {} instance={}", telemetry.serviceName(), telemetry.instanceId());

        boolean detectorHealthy = true;
        AnomalyResponse prediction;
        try {
            prediction = detectorClient.predict(telemetry);
        } catch (MlDetectorException e) {
            logger.warn("Detector failure during evaluation: {}", e.getMessage());
            detectorHealthy = false;
            prediction = new AnomalyResponse(
                    telemetry.serviceName(),
                    null,
                    null,
                    null,
                    "unavailable",
                    "unknown",
                    null
            );
        }

        DecisionRecord decision;
        if (decisionEngine != null) {
            decision = decisionEngine.evaluate(
                    prediction,
                    telemetry.serviceName(),
                    telemetry.instanceId(),
                    telemetry.transactionInFlight(),
                    detectorHealthy
            );
        } else {
            decision = DecisionRecord.normal(telemetry.serviceName(), 0.0, 0.0, "unknown", "v1.0");
        }

        RecoveryResult recovery = null;
        if (recoveryExecutor != null && decision.outcome() == DecisionOutcome.AUTO_HEAL_ELIGIBLE) {
            recovery = recoveryExecutor.execute(decision);
        }

        return new TelemetryEvaluationResult(prediction, decision, recovery);
    }

    public DetectorHealthResponse detectorHealth() {
        return detectorClient.health();
    }

    public List<DecisionRecord> getDecisionAuditLog() {
        return incidentTracker != null ? incidentTracker.getAuditLog() : List.of();
    }

    public List<RecoveryResult> getRecoveryAuditLog() {
        return recoveryExecutor != null ? recoveryExecutor.getExecutionAuditLog() : List.of();
    }

    public PolicyProperties getPolicyProperties() {
        return policyProperties;
    }
}