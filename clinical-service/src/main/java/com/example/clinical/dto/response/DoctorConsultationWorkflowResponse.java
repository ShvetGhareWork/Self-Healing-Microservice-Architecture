package com.example.clinical.dto.response;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record DoctorConsultationWorkflowResponse(
        UUID encounterId,
        Long patientId,
        List<ClinicalEntryResponse> entries,
        Instant completedAt
) {}
