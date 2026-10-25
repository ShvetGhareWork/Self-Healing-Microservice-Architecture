package com.example.watcher.engine;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Default implementation of ActionHandler that logs execution and simulates recovery.
 * Can be replaced by Kubernetes or Docker API implementations.
 */
@Component
public class DefaultActionHandler implements ActionHandler {

    private static final Logger logger = LoggerFactory.getLogger(DefaultActionHandler.class);

    @Override
    public boolean execute(String action, String serviceName, String instanceId) {
        logger.info("Executing recovery action: action={} service={} instance={}", action, serviceName, instanceId);
        return true;
    }
}
