package com.example.clinical.dto.request;

import com.example.clinical.domain.enums.EntryType;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotNull;

public class CreateClinicalEntryRequest {

    @NotNull(message = "Entry type is required")
    private EntryType type;

    @NotNull(message = "Content is required")
    private JsonNode content;

    public CreateClinicalEntryRequest() {}

    public CreateClinicalEntryRequest(EntryType type, JsonNode content) {
        this.type = type;
        this.content = content;
    }

    public EntryType getType() {
        return type;
    }

    public void setType(EntryType type) {
        this.type = type;
    }

    public JsonNode getContent() {
        return content;
    }

    public void setContent(JsonNode content) {
        this.content = content;
    }
}
