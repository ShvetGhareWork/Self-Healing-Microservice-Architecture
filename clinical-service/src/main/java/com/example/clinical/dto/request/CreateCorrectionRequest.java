package com.example.clinical.dto.request;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public class CreateCorrectionRequest {

    @NotNull(message = "expectedHeadEntryId is required")
    private UUID expectedHeadEntryId;

    @NotBlank(message = "correctionReason is required and must not be blank")
    private String correctionReason;

    @NotNull(message = "Content is required")
    private JsonNode content;

    public CreateCorrectionRequest() {}

    public CreateCorrectionRequest(UUID expectedHeadEntryId, String correctionReason, JsonNode content) {
        this.expectedHeadEntryId = expectedHeadEntryId;
        this.correctionReason = correctionReason;
        this.content = content;
    }

    public UUID getExpectedHeadEntryId() {
        return expectedHeadEntryId;
    }

    public void setExpectedHeadEntryId(UUID expectedHeadEntryId) {
        this.expectedHeadEntryId = expectedHeadEntryId;
    }

    public String getCorrectionReason() {
        return correctionReason;
    }

    public void setCorrectionReason(String correctionReason) {
        this.correctionReason = correctionReason;
    }

    public JsonNode getContent() {
        return content;
    }

    public void setContent(JsonNode content) {
        this.content = content;
    }
}
