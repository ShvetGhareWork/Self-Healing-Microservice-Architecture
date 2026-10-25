package com.example.watcher.engine;

/**
 * Interface for executing recovery actions against microservices or infrastructure.
 */
public interface ActionHandler {

    /**
     * Execute a recovery action.
     *
     * @param action      The action name (e.g. RESTART_POD, DELETE_POD, SCALE_UP)
     * @param serviceName The target service
     * @param instanceId  Optional target instance/pod
     * @return true if successful
     */
    boolean execute(String action, String serviceName, String instanceId);
}
