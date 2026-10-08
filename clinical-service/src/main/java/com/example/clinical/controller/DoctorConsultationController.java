package com.example.clinical.controller;

import com.example.clinical.dto.request.consultation.DoctorConsultationWorkflowRequest;
import com.example.clinical.dto.response.DoctorConsultationWorkflowResponse;
import com.example.clinical.security.SecurityUtils;
import com.example.clinical.service.DoctorConsultationWorkflowService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/clinical/v1/encounters/{encounterId}/consultation-workflow")
public class DoctorConsultationController {

    private final DoctorConsultationWorkflowService workflowService;

    public DoctorConsultationController(DoctorConsultationWorkflowService workflowService) {
        this.workflowService = workflowService;
    }

    @PostMapping
    public ResponseEntity<DoctorConsultationWorkflowResponse> recordConsultationWorkflow(
            @PathVariable("encounterId") UUID encounterId,
            @Valid @RequestBody DoctorConsultationWorkflowRequest request) {
        // Enforce that caller is authenticated
        SecurityUtils.getAuthenticatedClinicalRole();
        DoctorConsultationWorkflowResponse response = workflowService.executeWorkflow(encounterId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }
}
