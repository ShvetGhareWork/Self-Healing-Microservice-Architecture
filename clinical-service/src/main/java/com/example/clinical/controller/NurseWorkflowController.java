package com.example.clinical.controller;

import com.example.clinical.dto.request.nursing.NurseWorkflowRequest;
import com.example.clinical.dto.response.NurseWorkflowResponse;
import com.example.clinical.security.SecurityUtils;
import com.example.clinical.service.NurseWorkflowService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/clinical/v1/encounters/{encounterId}/nursing-workflow")
public class NurseWorkflowController {

    private final NurseWorkflowService workflowService;

    public NurseWorkflowController(NurseWorkflowService workflowService) {
        this.workflowService = workflowService;
    }

    @PostMapping
    public ResponseEntity<NurseWorkflowResponse> recordNursingWorkflow(
            @PathVariable("encounterId") UUID encounterId,
            @Valid @RequestBody NurseWorkflowRequest request) {
        // Enforce that caller is authenticated with a valid clinical role
        SecurityUtils.getAuthenticatedClinicalRole();
        NurseWorkflowResponse response = workflowService.executeWorkflow(encounterId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }
}
