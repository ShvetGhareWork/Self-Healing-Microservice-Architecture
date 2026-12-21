package com.example.clinical.service;

import com.example.clinical.dto.ClinicalAlertEvent;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class ClinicalAlertServiceTest {

    private final ClinicalAlertService alertService = new ClinicalAlertService();

    @AfterEach
    void tearDown() {
        alertService.shutdown();
    }

    @Test
    void publishAlertStoresInRecentFeedAndFiltersByRole() {
        UUID encounterId = UUID.randomUUID();
        UUID entryId = UUID.randomUUID();

        ClinicalAlertEvent criticalEvent = alertService.publishAlert(
                "CRITICAL_LAB_RESULT",
                "CRITICAL",
                encounterId,
                entryId,
                42L,
                "CRITICAL Lab Result Verified: Troponin I",
                "Troponin I elevated at 2.4 ng/mL",
                "PAT-2026-0001",
                "PATHOLOGIST",
                List.of("DOCTOR", "NURSE", "PATHOLOGIST")
        );

        assertThat(criticalEvent.alertId()).isNotNull();
        assertThat(criticalEvent.acknowledged()).isFalse();

        assertThat(alertService.getRecentAlerts(Set.of("DOCTOR"))).hasSize(1);
        assertThat(alertService.getRecentAlerts(Set.of("LAB_TECHNICIAN"))).isEmpty();
        assertThat(alertService.getRecentAlerts(Set.of("ADMIN"))).hasSize(1);

        boolean acked = alertService.acknowledgeAlert(criticalEvent.alertId());
        assertThat(acked).isTrue();
        assertThat(alertService.getRecentAlerts(Set.of("DOCTOR")).get(0).acknowledged()).isTrue();
    }

    @Test
    void subscribeRegistersEmitterAndCleansUpOnShutdown() {
        SseEmitter emitter = alertService.subscribe(Set.of("LAB_TECHNICIAN"), "LTC-2026-0001");
        assertThat(emitter).isNotNull();
        assertThat(alertService.activeSubscriberCount()).isEqualTo(1);

        alertService.shutdown();
        assertThat(alertService.activeSubscriberCount()).isZero();
    }
}
