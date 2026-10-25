package com.example.clinical.dto.response;

import com.fasterxml.jackson.databind.JsonNode;

import java.time.Instant;
import java.util.UUID;

public record EncounterResponse(
        UUID encounterId,
        Long patientId,
        JsonNode externalReferences,
        Instant createdAt,
        AuthorResponse createdBy
) {}
