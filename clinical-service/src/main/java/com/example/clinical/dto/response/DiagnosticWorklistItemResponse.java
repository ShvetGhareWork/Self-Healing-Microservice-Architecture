package com.example.clinical.dto.response;

import com.fasterxml.jackson.databind.JsonNode;

import java.time.Instant;
import java.util.UUID;

public record DiagnosticWorklistItemResponse(
        UUID orderEntryId,
        UUID encounterId,
        Long patientId,
        String orderType,
        String orderKind,
        String requestedItem,
        String catalogCode,
        String priority,
        String indication,
        String status,
        Instant orderedAt,
        AuthorResponse orderedBy,
        ClinicalEntryResponse specimenEntry,
        ClinicalEntryResponse resultEntry,
        ClinicalEntryResponse pathologyReportEntry,
        JsonNode orderDetails,
        UUID documentId,
        String documentFileName
) {
}
