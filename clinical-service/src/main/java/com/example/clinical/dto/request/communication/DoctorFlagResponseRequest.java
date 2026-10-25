package com.example.clinical.dto.request.communication;

import com.example.clinical.domain.enums.EntryType;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.UUID;

public record DoctorFlagResponseRequest(
        UUID flagEntryId,
        EntryType entryType,
        String response,
        String message,
        String instructions,
        String plan,
        String notes,
        JsonNode content
) {
    public boolean hasContent() {
        return (response != null && !response.isBlank())
                || (message != null && !message.isBlank())
                || (instructions != null && !instructions.isBlank())
                || (plan != null && !plan.isBlank())
                || (notes != null && !notes.isBlank())
                || (content != null && !content.isNull() && !content.isEmpty());
    }
}
