package com.example.clinical.dto.response;

import com.example.clinical.domain.enums.EntryType;

import java.time.Instant;
import java.util.UUID;

public record ClinicalEntryResponse(
        UUID entryId,
        UUID encounterId,
        Long patientId,
        EntryType type,
        Object content,
        AuthorResponse author,
        Instant recordedAt,
        Instant attestedAt,
        UUID correctionRootEntryId,
        UUID supersedesEntryId,
        String correctionReason
) {}
