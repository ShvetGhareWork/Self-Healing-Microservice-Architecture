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
            case CONSULTATION -> parseConsultation(content);
            case FINDINGS -> parseFindings(content);
            case DIAGNOSIS -> parseDiagnosis(content);
            case DIFFERENTIAL -> parseDifferential(content);
            case TREATMENT_PLAN -> parseTreatmentPlan(content);
            case SOAP_NOTE -> parseSoapNote(content);
            case FOLLOW_UP -> parseFollowUp(content);
            case NURSING_NOTE -> parseNursingNote(content);
            case FLUID_IO -> parseFluidIo(content);
            case INCIDENT -> parseIncident(content);
            case HANDOVER -> parseHandover(content);
            case FLAG_FOR_DOCTOR -> parseFlagForDoctor(content);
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
            String measurementType = getRequiredStringWithFallback(mNode, "measurementType", "type", "Vital measurement");
            BigDecimal numericValue = getRequiredBigDecimalWithFallback(mNode, "numericValue", "value", "Vital measurement");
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
        String medicationDisplay = getRequiredStringWithFallback(content, "medicationDisplay", "medication", "Medication administration");
        BigDecimal doseValue = getRequiredPositiveBigDecimalWithFallback(content, "doseValue", "dose", "Medication administration");
        String doseUnit = getRequiredStringWithFallback(content, "doseUnit", "unit", "Medication administration");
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

    private ClinicalEntryPayload.GenericContentPayload parseConsultation(JsonNode content) {
        if (getOptionalString(content, "chiefComplaint") == null
                && getOptionalString(content, "reason") == null
                && getOptionalString(content, "response") == null
                && getOptionalString(content, "message") == null) {
            throw new InvalidClinicalOperationException("Consultation requires non-blank field 'chiefComplaint'");
        }
        return new ClinicalEntryPayload.GenericContentPayload(content.toString());
    }

    private ClinicalEntryPayload.GenericContentPayload parseFindings(JsonNode content) {
        getRequiredStringWithFallback(content, "clinicalFindings", "physicalExam", "Findings");
        return new ClinicalEntryPayload.GenericContentPayload(content.toString());
    }

    private ClinicalEntryPayload.GenericContentPayload parseDiagnosis(JsonNode content) {
        getRequiredStringWithFallback(content, "diagnosis", "primaryDiagnosis", "Diagnosis");
        return new ClinicalEntryPayload.GenericContentPayload(content.toString());
    }

    private ClinicalEntryPayload.GenericContentPayload parseDifferential(JsonNode content) {
        if (!content.has("diagnoses") || content.get("diagnoses").isNull()) {
            throw new InvalidClinicalOperationException("Differential diagnosis requires non-empty 'diagnoses'");
        }
        JsonNode diagnosesNode = content.get("diagnoses");
        if (diagnosesNode.isArray()) {
            if (diagnosesNode.isEmpty()) {
                throw new InvalidClinicalOperationException("Differential diagnosis requires non-empty 'diagnoses' array");
            }
        } else if (diagnosesNode.isTextual()) {
            if (diagnosesNode.asText().isBlank()) {
                throw new InvalidClinicalOperationException("Differential diagnosis requires non-empty 'diagnoses'");
            }
        } else {
            throw new InvalidClinicalOperationException("Differential diagnosis 'diagnoses' must be an array or string");
        }
        return new ClinicalEntryPayload.GenericContentPayload(content.toString());
    }

    private ClinicalEntryPayload.GenericContentPayload parseTreatmentPlan(JsonNode content) {
        if (getOptionalString(content, "plan") == null
                && getOptionalString(content, "response") == null) {
            throw new InvalidClinicalOperationException("Treatment plan requires non-blank field 'plan'");
        }
        return new ClinicalEntryPayload.GenericContentPayload(content.toString());
    }

    private ClinicalEntryPayload.GenericContentPayload parseSoapNote(JsonNode content) {
        getRequiredString(content, "subjective", "SOAP note");
        return new ClinicalEntryPayload.GenericContentPayload(content.toString());
    }

    private ClinicalEntryPayload.GenericContentPayload parseFollowUp(JsonNode content) {
        if (getOptionalString(content, "instructions") == null
                && getOptionalString(content, "response") == null) {
            throw new InvalidClinicalOperationException("Follow-up requires non-blank field 'instructions'");
        }
        return new ClinicalEntryPayload.GenericContentPayload(content.toString());
    }

    private ClinicalEntryPayload.GenericContentPayload parseNursingNote(JsonNode content) {
        getRequiredString(content, "note", "Nursing note");
        return new ClinicalEntryPayload.GenericContentPayload(content.toString());
    }

    private ClinicalEntryPayload.GenericContentPayload parseFluidIo(JsonNode content) {
        getRequiredStringWithFallback(content, "category", "type", "Fluid I/O");
        getRequiredPositiveBigDecimalWithFallback(content, "amount", "volume", "Fluid I/O");
        getRequiredString(content, "unit", "Fluid I/O");
        return new ClinicalEntryPayload.GenericContentPayload(content.toString());
    }

    private ClinicalEntryPayload.GenericContentPayload parseIncident(JsonNode content) {
        getRequiredStringWithFallback(content, "incidentType", "type", "Incident");
        getRequiredString(content, "description", "Incident");
        return new ClinicalEntryPayload.GenericContentPayload(content.toString());
    }

    private ClinicalEntryPayload.GenericContentPayload parseHandover(JsonNode content) {
        getRequiredString(content, "summary", "Handover");
        return new ClinicalEntryPayload.GenericContentPayload(content.toString());
    }

    private ClinicalEntryPayload.GenericContentPayload parseFlagForDoctor(JsonNode content) {
        getRequiredStringWithFallback(content, "message", "reason", "Flag for Doctor");
        return new ClinicalEntryPayload.GenericContentPayload(content.toString());
    }

    private BigDecimal getRequiredBigDecimalWithFallback(JsonNode node, String primaryField, String fallbackField, String context) {
        if (node.has(primaryField) && !node.get(primaryField).isNull() && node.get(primaryField).isNumber()) {
            return new BigDecimal(node.get(primaryField).asText());
        }
        if (node.has(fallbackField) && !node.get(fallbackField).isNull() && node.get(fallbackField).isNumber()) {
            return new BigDecimal(node.get(fallbackField).asText());
        }
        throw new InvalidClinicalOperationException(context + " requires numeric field '" + primaryField + "'");
    }

    private BigDecimal getRequiredPositiveBigDecimalWithFallback(JsonNode node, String primaryField, String fallbackField, String context) {
        BigDecimal val = getRequiredBigDecimalWithFallback(node, primaryField, fallbackField, context);
        if (val.compareTo(BigDecimal.ZERO) <= 0) {
            throw new InvalidClinicalOperationException(context + " field '" + primaryField + "' must be greater than zero");
        }
        return val;
    }

    private String getRequiredStringWithFallback(JsonNode node, String primaryField, String fallbackField, String context) {
        String val = getOptionalString(node, primaryField);
        if (val != null) {
            return val;
        }
        val = getOptionalString(node, fallbackField);
        if (val != null) {
            return val;
        }
        throw new InvalidClinicalOperationException(context + " requires non-blank field '" + primaryField + "'");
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
