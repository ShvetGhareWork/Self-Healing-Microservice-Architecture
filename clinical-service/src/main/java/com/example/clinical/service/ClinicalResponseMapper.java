package com.example.clinical.service;

import com.example.clinical.domain.entity.ClinicalEncounter;
import com.example.clinical.domain.entity.ClinicalEntry;
import com.example.clinical.domain.entity.ClinicalEntryContent;
import com.example.clinical.domain.entity.ClinicalOrder;
import com.example.clinical.domain.entity.MedicationAdministration;
import com.example.clinical.domain.entity.PrescriptionItem;
import com.example.clinical.domain.entity.VitalMeasurement;
import com.example.clinical.dto.response.AuthorResponse;
import com.example.clinical.dto.response.ClinicalEntryResponse;
import com.example.clinical.dto.response.ClinicalOrderResponseDto;
import com.example.clinical.dto.response.EncounterResponse;
import com.example.clinical.dto.response.MedicationAdministrationResponseDto;
import com.example.clinical.dto.response.PageResponse;
import com.example.clinical.dto.response.PrescriptionItemResponseDto;
import com.example.clinical.dto.response.PrescriptionResponseDto;
import com.example.clinical.dto.response.VitalMeasurementResponseDto;
import com.example.clinical.dto.response.VitalsResponseDto;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;

@Component
public class ClinicalResponseMapper {

    private final ObjectMapper objectMapper;
    private final ClinicalEntryService clinicalEntryService;
    private final EncounterService encounterService;

    public ClinicalResponseMapper(ObjectMapper objectMapper,
                                  ClinicalEntryService clinicalEntryService,
                                  EncounterService encounterService) {
        this.objectMapper = objectMapper;
        this.clinicalEntryService = clinicalEntryService;
        this.encounterService = encounterService;
    }

    public EncounterResponse toEncounterResponse(ClinicalEncounter encounter) {
        JsonNode externalReferences = null;
        if (encounter.getExternalReferences() != null && !encounter.getExternalReferences().isBlank()) {
            try {
                externalReferences = objectMapper.readTree(encounter.getExternalReferences());
            } catch (JsonProcessingException e) {
                // Return null if not parseable JSON
            }
        }

        AuthorResponse createdBy = new AuthorResponse(
                encounter.getCreatedByUserId(),
                encounter.getCreatedByStaffId(),
                null
        );

        return new EncounterResponse(
                encounter.getEncounterId(),
                encounter.getPatientServiceId(),
                externalReferences,
                encounter.getCreatedAt(),
                createdBy
        );
    }

    public PageResponse<EncounterResponse> toEncounterPageResponse(Page<ClinicalEncounter> page) {
        List<EncounterResponse> items = page.getContent().stream()
                .map(this::toEncounterResponse)
                .toList();

        return new PageResponse<>(
                items,
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages()
        );
    }

    public ClinicalEntryResponse toEntryResponse(ClinicalEntry entry, Long patientId) {
        Long effectivePatientId = patientId;
        if (effectivePatientId == null) {
            ClinicalEncounter enc = encounterService.getEncounter(entry.getEncounterId());
            effectivePatientId = enc.getPatientServiceId();
        }

        Object typedContent = resolveTypedContent(entry);

        AuthorResponse author = new AuthorResponse(
                entry.getAuthorUserId(),
                entry.getAuthorStaffId(),
                entry.getAuthorRole() != null ? entry.getAuthorRole().name() : null
        );

        return new ClinicalEntryResponse(
                entry.getEntryId(),
                entry.getEncounterId(),
                effectivePatientId,
                entry.getEntryType(),
                typedContent,
                author,
                entry.getRecordedAt(),
                entry.getAttestedAt(),
                entry.getCorrectionRootEntryId(),
                entry.getSupersedesEntryId(),
                entry.getCorrectionReason()
        );
    }

    public PageResponse<ClinicalEntryResponse> toEntryPageResponse(Page<ClinicalEntry> page, Long patientId) {
        List<ClinicalEntryResponse> items = page.getContent().stream()
                .map(e -> toEntryResponse(e, patientId))
                .toList();

        return new PageResponse<>(
                items,
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages()
        );
    }

    private Object resolveTypedContent(ClinicalEntry entry) {
        return switch (entry.getEntryType()) {
            case PRESCRIPTION -> {
                List<PrescriptionItem> items = clinicalEntryService.getPrescriptionItems(entry.getEntryId());
                List<PrescriptionItemResponseDto> itemDtos = items.stream().map(i -> new PrescriptionItemResponseDto(
                        i.getPrescriptionItemId(),
                        i.getItemNumber(),
                        i.getMedicationDisplay(),
                        i.getCatalogCode(),
                        i.getDoseValue(),
                        i.getDoseUnit(),
                        i.getRoute(),
                        i.getFrequency(),
                        i.getDuration()
                )).toList();
                yield new PrescriptionResponseDto(itemDtos);
            }
            case LAB_ORDER, IMAGING_ORDER, PROCEDURE_ORDER -> {
                Optional<ClinicalOrder> orderOpt = clinicalEntryService.getClinicalOrder(entry.getEntryId());
                if (orderOpt.isPresent()) {
                    ClinicalOrder o = orderOpt.get();
                    JsonNode detailsNode = null;
                    if (o.getDetails() != null) {
                        try {
                            detailsNode = objectMapper.readTree(o.getDetails());
                        } catch (JsonProcessingException ignored) {}
                    }
                    yield new ClinicalOrderResponseDto(
                            o.getOrderKind(),
                            o.getRequestedItem(),
                            o.getCatalogCode(),
                            o.getPriority(),
                            o.getIndication(),
                            detailsNode
                    );
                }
                yield null;
            }
            case VITALS -> {
                List<VitalMeasurement> measurements = clinicalEntryService.getVitalMeasurements(entry.getEntryId());
                List<VitalMeasurementResponseDto> measurementDtos = measurements.stream().map(m -> new VitalMeasurementResponseDto(
                        m.getMeasurementId(),
                        m.getMeasurementType(),
                        m.getNumericValue(),
                        m.getUnit(),
                        m.getObservedAt()
                )).toList();
                yield new VitalsResponseDto(measurementDtos);
            }
            case MEDICATION_ADMINISTRATION -> {
                Optional<MedicationAdministration> adminOpt = clinicalEntryService.getMedicationAdministration(entry.getEntryId());
                yield adminOpt.map(a -> new MedicationAdministrationResponseDto(
                        a.getPrescriptionItemId(),
                        a.getMedicationDisplay(),
                        a.getDoseValue(),
                        a.getDoseUnit(),
                        a.getRoute(),
                        a.getAdministeredAt()
                )).orElse(null);
            }
            default -> {
                Optional<ClinicalEntryContent> contentOpt = clinicalEntryService.getGenericContent(entry.getEntryId());
                if (contentOpt.isPresent()) {
                    try {
                        yield objectMapper.readTree(contentOpt.get().getContent());
                    } catch (JsonProcessingException e) {
                        yield contentOpt.get().getContent();
                    }
                }
                yield null;
            }
        };
    }
}
