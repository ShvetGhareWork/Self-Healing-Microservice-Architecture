package com.example.watcher.client;

import com.example.watcher.model.AnomalyResponse;
import com.example.watcher.model.DetectorHealthResponse;
import com.example.watcher.model.TelemetryRequest;

public interface MlAnomalyDetectorClient {

    AnomalyResponse predict(TelemetryRequest telemetry);

    DetectorHealthResponse health();
}