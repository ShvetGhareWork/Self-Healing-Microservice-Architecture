package com.example.clinical.service;

import com.example.clinical.domain.enums.EntryType;
import com.example.clinical.domain.enums.OrderKind;
import com.example.clinical.domain.enums.OrderPriority;
import com.example.clinical.exception.InvalidClinicalOperationException;
import com.example.clinical.service.payload.ClinicalEntryPayload;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Component
public class ClinicalEntryPayloadParser {

    public ClinicalEntryPayload parse(EntryType entryType, JsonNode content) {
        if (content == null || content.isNull() || content.isMissingNode() || (content.isObject() && content.isEmpty())) {
            throw new InvalidClinicalOperationException("Entry content must not be null or empty");
        }

        return switch (entryType) {
            case PRESCRIPTION -> parsePrescription(content);
            case LAB_ORDER -> parseOrder(OrderKind.LAB, content);
            case IMAGING_ORDER -> parseOrder(OrderKind.IMAGING, content);
            case PROCEDURE_ORDER -> parseOrder(OrderKind.PROCEDURE, content);
            case VITALS -> parseVitals(content);
            case MEDICATION_ADMINISTRATION -> parseMedicationAdministration(content);
            default -> parseGeneric(content);
        };
    }

    private ClinicalEntryPayload.PrescriptionPayload parsePrescription(JsonNode content) {
        JsonNode itemsNode = content.get("items");
        if (itemsNode == null || !itemsNode.isArray() || itemsNode.isEmpty()) {
            throw new InvalidClinicalOperationException("Prescription must contain a non-empty 'items' array");
        }

        List<ClinicalEntryPayload.PrescriptionItemCommand> items = new ArrayList<>();
        int index = 1;
        for (JsonNode itemNode : itemsNode) {
            String medicationDisplay = getRequiredString(itemNode, "medicationDisplay", "Prescription item");
            BigDecimal doseValue = getRequiredPositiveBigDecimal(itemNode, "doseValue", "Prescription item");
            String doseUnit = getRequiredString(itemNode, "doseUnit", "Prescription item");
            String route = getRequiredString(itemNode, "route", "Prescription item");

            Integer itemNumber = itemNode.has("itemNumber") && itemNode.get("itemNumber").isInt()
                    ? itemNode.get("itemNumber").asInt()
                    : index;
            String catalogCode = getOptionalString(itemNode, "catalogCode");
            String frequency = getOptionalString(itemNode, "frequency");
            String duration = getOptionalString(itemNode, "duration");

            items.add(new ClinicalEntryPayload.PrescriptionItemCommand(
                    itemNumber,
                    medicationDisplay,
                    catalogCode,
                    doseValue,
                    doseUnit,
                    route,
                    frequency,
                    duration
            ));
            index++;
        }

        return new ClinicalEntryPayload.PrescriptionPayload(items);
    }

    private ClinicalEntryPayload.ClinicalOrderPayload parseOrder(OrderKind defaultKind, JsonNode content) {
        String requestedItem = getRequiredString(content, "requestedItem", "Clinical order");
        String catalogCode = getOptionalString(content, "catalogCode");
        String indication = getOptionalString(content, "indication");

        String priority = getOptionalString(content, "priority");
        if (priority != null) {
            try {
                OrderPriority.valueOf(priority.toUpperCase());
                priority = priority.toUpperCase();
            } catch (IllegalArgumentException e) {
                throw new InvalidClinicalOperationException("Invalid order priority: " + priority + ". Expected ROUTINE, URGENT, or STAT");
            }
        }

        String details = null;
        if (content.has("details") && !content.get("details").isNull()) {
            details = content.get("details").toString();
        }

        OrderKind kind = defaultKind;
        if (content.has("orderKind") && !content.get("orderKind").isNull()) {
            try {
                kind = OrderKind.valueOf(content.get("orderKind").asText().toUpperCase());
            } catch (IllegalArgumentException e) {
                throw new InvalidClinicalOperationException("Invalid orderKind: " + content.get("orderKind").asText());
            }
        }

        return new ClinicalEntryPayload.ClinicalOrderPayload(
                kind,
                requestedItem,
                catalogCode,
                priority,
                indication,
                details
        );
    }

    private ClinicalEntryPayload.VitalsPayload parseVitals(JsonNode content) {
        JsonNode measurementsNode = content.get("measurements");
        if (measurementsNode == null || !measurementsNode.isArray() || measurementsNode.isEmpty()) {
            throw new InvalidClinicalOperationException("Vitals entry must contain a non-empty 'measurements' array");
        }

        List<ClinicalEntryPayload.VitalMeasurementCommand> measurements = new ArrayList<>();
        for (JsonNode mNode : measurementsNode) {
            String measurementType = getRequiredString(mNode, "measurementType", "Vital measurement");
            BigDecimal numericValue = getRequiredBigDecimal(mNode, "numericValue", "Vital measurement");
            String unit = getRequiredString(mNode, "unit", "Vital measurement");

            Instant observedAt = Instant.now();
            if (mNode.has("observedAt") && !mNode.get("observedAt").isNull()) {
                try {
                    observedAt = Instant.parse(mNode.get("observedAt").asText());
                } catch (DateTimeParseException e) {
                    throw new InvalidClinicalOperationException("Invalid observedAt timestamp in vital measurement: " + mNode.get("observedAt").asText());
                }
            }

            measurements.add(new ClinicalEntryPayload.VitalMeasurementCommand(
                    measurementType,
                    numericValue,
                    unit,
                    observedAt
            ));
        }

        return new ClinicalEntryPayload.VitalsPayload(measurements);
    }

    private ClinicalEntryPayload.MedicationAdministrationPayload parseMedicationAdministration(JsonNode content) {
        String medicationDisplay = getRequiredString(content, "medicationDisplay", "Medication administration");
        BigDecimal doseValue = getRequiredPositiveBigDecimal(content, "doseValue", "Medication administration");
        String doseUnit = getRequiredString(content, "doseUnit", "Medication administration");
        String route = getRequiredString(content, "route", "Medication administration");

        UUID prescriptionItemId = null;
        if (content.has("prescriptionItemId") && !content.get("prescriptionItemId").isNull() && !content.get("prescriptionItemId").asText().isBlank()) {
            try {
                prescriptionItemId = UUID.fromString(content.get("prescriptionItemId").asText());
            } catch (IllegalArgumentException e) {
                throw new InvalidClinicalOperationException("Invalid prescriptionItemId UUID: " + content.get("prescriptionItemId").asText());
            }
        }

        Instant administeredAt = Instant.now();
        if (content.has("administeredAt") && !content.get("administeredAt").isNull()) {
            try {
                administeredAt = Instant.parse(content.get("administeredAt").asText());
            } catch (DateTimeParseException e) {
                throw new InvalidClinicalOperationException("Invalid administeredAt timestamp: " + content.get("administeredAt").asText());
            }
        }

        return new ClinicalEntryPayload.MedicationAdministrationPayload(
                prescriptionItemId,
                medicationDisplay,
                doseValue,
                doseUnit,
                route,
                administeredAt
        );
    }

    private ClinicalEntryPayload.GenericContentPayload parseGeneric(JsonNode content) {
        return new ClinicalEntryPayload.GenericContentPayload(content.toString());
    }

    private String getRequiredString(JsonNode node, String field, String context) {
        if (!node.has(field) || node.get(field).isNull() || node.get(field).asText().isBlank()) {
            throw new InvalidClinicalOperationException(context + " requires non-blank field '" + field + "'");
        }
        return node.get(field).asText().trim();
    }

    private String getOptionalString(JsonNode node, String field) {
        if (node.has(field) && !node.get(field).isNull() && !node.get(field).asText().isBlank()) {
            return node.get(field).asText().trim();
        }
        return null;
    }

    private BigDecimal getRequiredBigDecimal(JsonNode node, String field, String context) {
        if (!node.has(field) || node.get(field).isNull() || !node.get(field).isNumber()) {
            throw new InvalidClinicalOperationException(context + " requires numeric field '" + field + "'");
        }
        return new BigDecimal(node.get(field).asText());
    }

    private BigDecimal getRequiredPositiveBigDecimal(JsonNode node, String field, String context) {
        BigDecimal val = getRequiredBigDecimal(node, field, context);
        if (val.compareTo(BigDecimal.ZERO) <= 0) {
            throw new InvalidClinicalOperationException(context + " field '" + field + "' must be greater than zero");
        }
        return val;
    }
}
