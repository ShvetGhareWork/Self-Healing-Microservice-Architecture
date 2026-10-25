package com.example.watcher.model;

import com.fasterxml.jackson.annotation.JsonProperty;

public record DetectorHealthResponse(
        String status,
        @JsonProperty("model_loaded") Boolean modelLoaded,
        String detector,
        @JsonProperty("model_version") String modelVersion
) {
}