package com.example.clinical.dto.response;

import com.example.clinical.domain.enums.OrderKind;
import com.fasterxml.jackson.databind.JsonNode;

public record ClinicalOrderResponseDto(
        OrderKind orderKind,
        String requestedItem,
        String catalogCode,
        String priority,
        String indication,
        JsonNode details
) {}
