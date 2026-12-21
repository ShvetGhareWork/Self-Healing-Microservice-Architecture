package com.example.clinical.service;

import com.example.clinical.dto.ClinicalAlertEvent;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

@Service
public class ClinicalAlertService {

    private static final Logger log = LoggerFactory.getLogger(ClinicalAlertService.class);
    private static final int MAX_RECENT_ALERTS = 50;
    private static final long EMITTER_TIMEOUT_MS = 0L;

    private record Subscriber(SseEmitter emitter, Set<String> roles, String staffId) {
        boolean matches(ClinicalAlertEvent event) {
            if (roles.contains("ADMIN")) {
                return true;
            }
            if (event.targetRoles() == null || event.targetRoles().isEmpty()) {
                return true;
            }
            return event.targetRoles().stream().anyMatch(roles::contains);
        }
    }

    private final CopyOnWriteArrayList<Subscriber> subscribers = new CopyOnWriteArrayList<>();
    private final ConcurrentLinkedDeque<ClinicalAlertEvent> recentAlerts = new ConcurrentLinkedDeque<>();
    private final ScheduledExecutorService heartbeatScheduler;

    public ClinicalAlertService() {
        this.heartbeatScheduler = Executors.newSingleThreadScheduledExecutor(r -> {
            Thread t = new Thread(r, "clinical-alert-heartbeat");
            t.setDaemon(true);
            return t;
        });
        this.heartbeatScheduler.scheduleAtFixedRate(this::sendHeartbeats, 25, 25, TimeUnit.SECONDS);
    }

    public SseEmitter subscribe(Collection<String> roles, String staffId) {
        SseEmitter emitter = new SseEmitter(EMITTER_TIMEOUT_MS);
        Set<String> normalizedRoles = roles == null ? Set.of() : Set.copyOf(roles);
        Subscriber subscriber = new Subscriber(emitter, normalizedRoles, staffId);
        subscribers.add(subscriber);

        emitter.onCompletion(() -> subscribers.remove(subscriber));
        emitter.onTimeout(() -> {
            subscribers.remove(subscriber);
            emitter.complete();
        });
        emitter.onError(ex -> subscribers.remove(subscriber));

        try {
            emitter.send(SseEmitter.event()
                    .name("connected")
                    .data("{\"status\":\"connected\",\"timestamp\":\"" + Instant.now() + "\"}"));
        } catch (IOException ex) {
            subscribers.remove(subscriber);
            emitter.completeWithError(ex);
        }
        return emitter;
    }

    public ClinicalAlertEvent publishAlert(
            String alertType,
            String severity,
            UUID encounterId,
            UUID entryId,
            Long patientId,
            String title,
            String summary,
            String triggeredByStaffId,
            String triggeredByRole,
            List<String> targetRoles
    ) {
        ClinicalAlertEvent event = new ClinicalAlertEvent(
                UUID.randomUUID(),
                alertType,
                severity,
                encounterId,
                entryId,
                patientId,
                title,
                summary,
                triggeredByStaffId,
                triggeredByRole,
                targetRoles == null ? List.of() : List.copyOf(targetRoles),
                Instant.now(),
                false
        );

        recentAlerts.addFirst(event);
        while (recentAlerts.size() > MAX_RECENT_ALERTS) {
            recentAlerts.pollLast();
        }

        broadcast("clinical_alert", event);
        return event;
    }

    public List<ClinicalAlertEvent> getRecentAlerts(Collection<String> roles) {
        Set<String> normalizedRoles = roles == null ? Set.of() : Set.copyOf(roles);
        boolean isAdmin = normalizedRoles.contains("ADMIN");
        List<ClinicalAlertEvent> result = new ArrayList<>();
        for (ClinicalAlertEvent event : recentAlerts) {
            if (isAdmin
                    || event.targetRoles() == null
                    || event.targetRoles().isEmpty()
                    || event.targetRoles().stream().anyMatch(normalizedRoles::contains)) {
                result.add(event);
            }
        }
        return result;
    }

    public boolean acknowledgeAlert(UUID alertId) {
        boolean updated = false;
        List<ClinicalAlertEvent> snapshot = new ArrayList<>(recentAlerts);
        for (int i = 0; i < snapshot.size(); i++) {
            ClinicalAlertEvent item = snapshot.get(i);
            if (item.alertId().equals(alertId)) {
                snapshot.set(i, item.withAcknowledged(true));
                updated = true;
            }
        }
        if (updated) {
            recentAlerts.clear();
            recentAlerts.addAll(snapshot);
            broadcast("alert_acknowledged", java.util.Map.of("alertId", alertId.toString()));
        }
        return updated;
    }

    public int activeSubscriberCount() {
        return subscribers.size();
    }

    private void broadcast(String eventName, Object payload) {
        List<Subscriber> dead = new ArrayList<>();
        for (Subscriber sub : subscribers) {
            if (payload instanceof ClinicalAlertEvent alert && !sub.matches(alert)) {
                continue;
            }
            try {
                sub.emitter().send(SseEmitter.event()
                        .name(eventName)
                        .data(payload, MediaType.APPLICATION_JSON));
            } catch (Exception ex) {
                log.debug("Removing closed SSE subscriber for staffId={}", sub.staffId());
                dead.add(sub);
            }
        }
        if (!dead.isEmpty()) {
            subscribers.removeAll(dead);
        }
    }

    private void sendHeartbeats() {
        if (subscribers.isEmpty()) {
            return;
        }
        List<Subscriber> dead = new ArrayList<>();
        for (Subscriber sub : subscribers) {
            try {
                sub.emitter().send(SseEmitter.event().comment("keepalive"));
            } catch (Exception ex) {
                dead.add(sub);
            }
        }
        if (!dead.isEmpty()) {
            subscribers.removeAll(dead);
        }
    }

    @PreDestroy
    public void shutdown() {
        heartbeatScheduler.shutdownNow();
        for (Subscriber sub : subscribers) {
            try {
                sub.emitter().complete();
            } catch (Exception ignored) {
            }
        }
        subscribers.clear();
    }
}
