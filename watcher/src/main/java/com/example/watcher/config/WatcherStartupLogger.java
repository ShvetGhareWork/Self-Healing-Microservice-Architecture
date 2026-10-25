package com.example.watcher.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Component
public class WatcherStartupLogger {

    private static final Logger logger = LoggerFactory.getLogger(WatcherStartupLogger.class);

    private final MlServiceProperties properties;

    public WatcherStartupLogger(MlServiceProperties properties) {
        this.properties = properties;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void logStartup() {
        logger.info("Watcher started; ML detector configured at {}", properties.baseUrl());
    }
}