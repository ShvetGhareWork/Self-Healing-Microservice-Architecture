package com.example.clinical.dto.request;

import com.fasterxml.jackson.databind.JsonNode;

public class CreateEncounterRequest {

    private JsonNode externalReferences;

    public CreateEncounterRequest() {}

    public CreateEncounterRequest(JsonNode externalReferences) {
        this.externalReferences = externalReferences;
    }

    public JsonNode getExternalReferences() {
        return externalReferences;
    }

    public void setExternalReferences(JsonNode externalReferences) {
        this.externalReferences = externalReferences;
    }
}
