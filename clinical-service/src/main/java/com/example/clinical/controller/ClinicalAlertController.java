package com.example.clinical.controller;

import com.example.clinical.dto.ClinicalAlertEvent;
import com.example.clinical.security.ClinicalPrincipal;
import com.example.clinical.security.SecurityUtils;
import com.example.clinical.service.ClinicalAlertService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/clinical/v1/alerts")
public class ClinicalAlertController {

    private final ClinicalAlertService clinicalAlertService;

    public ClinicalAlertController(ClinicalAlertService clinicalAlertService) {
        this.clinicalAlertService = clinicalAlertService;
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamAlerts() {
        SecurityUtils.getValidatedClinicalRole();
        ClinicalPrincipal principal = SecurityUtils.getCurrentPrincipal();
        return clinicalAlertService.subscribe(principal.roles(), principal.staffId());
    }

    @GetMapping("/recent")
    public ResponseEntity<List<ClinicalAlertEvent>> getRecentAlerts() {
        SecurityUtils.getValidatedClinicalRole();
        ClinicalPrincipal principal = SecurityUtils.getCurrentPrincipal();
        return ResponseEntity.ok(clinicalAlertService.getRecentAlerts(principal.roles()));
    }

    @PostMapping("/{alertId}/acknowledge")
    public ResponseEntity<Map<String, Object>> acknowledgeAlert(@PathVariable("alertId") UUID alertId) {
        SecurityUtils.getValidatedClinicalRole();
        boolean acknowledged = clinicalAlertService.acknowledgeAlert(alertId);
        return ResponseEntity.ok(Map.of(
                "alertId", alertId,
                "acknowledged", acknowledged
        ));
    }
}
