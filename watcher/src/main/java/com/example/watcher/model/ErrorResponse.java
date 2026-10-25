package com.example.watcher.model;

import java.util.Map;

public record ErrorResponse(String status, String message, Map<String, String> details) {
}