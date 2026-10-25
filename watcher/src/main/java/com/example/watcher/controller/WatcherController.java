package com.example.watcher.controller;

import com.example.watcher.config.PolicyProperties;
import com.example.watcher.model.AnomalyResponse;
import com.example.watcher.model.DecisionRecord;
import com.example.watcher.model.DetectorHealthResponse;
import com.example.watcher.model.RecoveryResult;
import com.example.watcher.model.TelemetryEvaluationResult;
import com.example.watcher.model.TelemetryRequest;
import com.example.watcher.service.WatcherService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/watcher")
public class WatcherController {

    private final WatcherService watcherService;

    public WatcherController(WatcherService watcherService) {
        this.watcherService = watcherService;
    }

    /**
     * Standard ML anomaly analysis endpoint (returns detector prediction).
     */
    @PostMapping("/analyze")
    public ResponseEntity<AnomalyResponse> analyze(@Valid @RequestBody TelemetryRequest telemetry) {
        return ResponseEntity.ok(watcherService.detectAnomaly(telemetry));
    }

    /**
     * Full self-healing pipeline endpoint: predicts anomaly, evaluates safety policies,
     * and triggers/logs recovery action.
     */
    @PostMapping("/evaluate")
    public ResponseEntity<TelemetryEvaluationResult> evaluate(@Valid @RequestBody TelemetryRequest telemetry) {
        return ResponseEntity.ok(watcherService.evaluateTelemetry(telemetry));
    }

    /**
     * Audit log of all decisions made by the Decision Engine.
     */
    @GetMapping("/decisions")
    public ResponseEntity<List<DecisionRecord>> decisions() {
        return ResponseEntity.ok(watcherService.getDecisionAuditLog());
    }

    /**
     * Audit log of all recovery execution actions (real and dry-run).
     */
    @GetMapping("/recoveries")
    public ResponseEntity<List<RecoveryResult>> recoveries() {
        return ResponseEntity.ok(watcherService.getRecoveryAuditLog());
    }

    /**
     * Active service recovery policy configuration.
     */
    @GetMapping("/policy")
    public ResponseEntity<PolicyProperties> policy() {
        return ResponseEntity.ok(watcherService.getPolicyProperties());
    }

    /**
     * Health check of the ML anomaly detector service.
     */
    @GetMapping("/health/detector")
    public ResponseEntity<DetectorHealthResponse> detectorHealth() {
        return ResponseEntity.ok(watcherService.detectorHealth());
    }
}