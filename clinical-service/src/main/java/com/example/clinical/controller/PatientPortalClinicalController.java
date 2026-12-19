package com.example.clinical.controller;

import com.example.clinical.domain.entity.ClinicalEncounter;
import com.example.clinical.domain.entity.ClinicalEntry;
import com.example.clinical.domain.entity.ClinicalEntryContent;
import com.example.clinical.domain.enums.EntryType;
import com.example.clinical.dto.response.DiagnosticWorklistItemResponse;
import com.example.clinical.dto.response.PatientPortalSummaryResponse;
import com.example.clinical.dto.response.PatientPortalSummaryResponse.CareSummaryItem;
import com.example.clinical.dto.response.PatientPortalSummaryResponse.EncounterSummary;
import com.example.clinical.dto.response.PatientPortalSummaryResponse.PrescriptionSummary;
import com.example.clinical.dto.response.PatientPortalSummaryResponse.VerifiedDiagnosticSummary;
import com.example.clinical.dto.response.PatientPortalSummaryResponse.VitalSnapshot;
import com.example.clinical.repository.ClinicalEncounterRepository;
import com.example.clinical.repository.ClinicalEntryContentRepository;
import com.example.clinical.repository.ClinicalEntryRepository;
import com.example.clinical.security.SecurityUtils;
import com.example.clinical.service.LabDiagnosticsService;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/clinical/v1/patients")
public class PatientPortalClinicalController {

    private final ClinicalEncounterRepository encounterRepository;
    private final ClinicalEntryRepository entryRepository;
    private final ClinicalEntryContentRepository contentRepository;
    private final LabDiagnosticsService labDiagnosticsService;
    private final ObjectMapper objectMapper;

    public PatientPortalClinicalController(ClinicalEncounterRepository encounterRepository,
                                           ClinicalEntryRepository entryRepository,
                                           ClinicalEntryContentRepository contentRepository,
                                           LabDiagnosticsService labDiagnosticsService,
                                           ObjectMapper objectMapper) {
        this.encounterRepository = encounterRepository;
        this.entryRepository = entryRepository;
        this.contentRepository = contentRepository;
        this.labDiagnosticsService = labDiagnosticsService;
        this.objectMapper = objectMapper;
    }

    @GetMapping("/{patientId}/portal-summary")
    public ResponseEntity<PatientPortalSummaryResponse> getPortalSummary(
            @PathVariable("patientId") Long patientId) {

        SecurityUtils.requirePatientOrClinicalAccess();

        List<ClinicalEncounter> encounters = encounterRepository
                .findByPatientServiceIdOrderByCreatedAtDescEncounterIdAsc(patientId);

        List<EncounterSummary> encounterSummaries = encounters.stream()
                .map(e -> {
                    String reason = null;
                    if (e.getExternalReferences() != null && !e.getExternalReferences().isBlank()) {
                        try {
                            JsonNode node = objectMapper.readTree(e.getExternalReferences());
                            if (node.hasNonNull("reason")) {
                                reason = node.get("reason").asText();
                            }
                        } catch (Exception ignored) {
                        }
                    }
                    return new EncounterSummary(e.getEncounterId(), e.getCreatedAt(), reason);
                })
                .toList();

        // 1. Verified diagnostics ONLY (pathologist-attested)
        List<VerifiedDiagnosticSummary> verifiedDiagnostics = labDiagnosticsService
                .getDiagnosticWorklist(null, "VERIFIED", null)
                .stream()
                .filter(item -> patientId.equals(item.patientId()))
                .map(this::toVerifiedSummary)
                .toList();

        // 2. Prescriptions, Latest Vitals, Diagnoses / Treatment Plan / Discharge
        List<PrescriptionSummary> prescriptions = new ArrayList<>();
        VitalSnapshot latestVitals = null;
        List<CareSummaryItem> diagnosesAndDischarge = new ArrayList<>();

        List<ClinicalEntry> allEntries = new ArrayList<>();
        for (ClinicalEncounter enc : encounters) {
            allEntries.addAll(entryRepository.findByEncounterIdOrderByRecordedAtAscEntryIdAsc(enc.getEncounterId()));
        }
        allEntries.sort(Comparator.comparing(ClinicalEntry::getRecordedAt).reversed());

        List<UUID> entryIds = allEntries.stream().map(ClinicalEntry::getEntryId).toList();
        Map<UUID, ClinicalEntryContent> contentMap = entryIds.isEmpty()
                ? Map.of()
                : contentRepository.findByEntryIdIn(entryIds).stream()
                        .collect(Collectors.toMap(ClinicalEntryContent::getEntryId, c -> c));

        for (ClinicalEntry entry : allEntries) {
            ClinicalEntryContent c = contentMap.get(entry.getEntryId());
            if (c == null || c.getContent() == null) continue;

            Map<String, Object> map;
            try {
                map = objectMapper.readValue(c.getContent(), new TypeReference<>() {});
            } catch (Exception e) {
                continue;
            }

            if (entry.getEntryType() == EntryType.PRESCRIPTION) {
                Object itemsObj = map.get("items");
                if (itemsObj instanceof List<?> itemsList) {
                    for (Object rawItem : itemsList) {
                        if (rawItem instanceof Map<?, ?> itemMap) {
                            prescriptions.add(new PrescriptionSummary(
                                    entry.getEntryId(),
                                    entry.getRecordedAt(),
                                    entry.getAuthorStaffId(),
                                    String.valueOf(itemMap.get("medicationDisplay") != null ? itemMap.get("medicationDisplay") : "Medication"),
                                    itemMap.get("doseValue"),
                                    itemMap.get("doseUnit") != null ? String.valueOf(itemMap.get("doseUnit")) : "",
                                    itemMap.get("route") != null ? String.valueOf(itemMap.get("route")) : "",
                                    itemMap.get("frequency") != null ? String.valueOf(itemMap.get("frequency")) : "",
                                    itemMap.get("duration") != null ? String.valueOf(itemMap.get("duration")) : ""
                            ));
                        }
                    }
                }
            } else if (entry.getEntryType() == EntryType.VITALS && latestVitals == null) {
                latestVitals = new VitalSnapshot(entry.getRecordedAt(), entry.getAuthorStaffId(), map);
            } else if (entry.getEntryType() == EntryType.DIAGNOSIS
                    || entry.getEntryType() == EntryType.TREATMENT_PLAN
                    || entry.getEntryType() == EntryType.DISCHARGE) {
                diagnosesAndDischarge.add(new CareSummaryItem(
                        entry.getEntryId(),
                        entry.getEntryType().name(),
                        entry.getRecordedAt(),
                        entry.getAuthorStaffId(),
                        map
                ));
            }
        }

        return ResponseEntity.ok(new PatientPortalSummaryResponse(
                patientId,
                encounterSummaries,
                verifiedDiagnostics,
                prescriptions,
                latestVitals,
                diagnosesAndDischarge
        ));
    }

    @SuppressWarnings("unchecked")
    private VerifiedDiagnosticSummary toVerifiedSummary(DiagnosticWorklistItemResponse item) {
        Map<String, Object> resContent = item.resultEntry() != null && item.resultEntry().content() != null
                ? objectMapper.convertValue(item.resultEntry().content(), new TypeReference<>() {})
                : Map.of();
        Map<String, Object> pathContent = item.pathologyReportEntry() != null && item.pathologyReportEntry().content() != null
                ? objectMapper.convertValue(item.pathologyReportEntry().content(), new TypeReference<>() {})
                : Map.of();

        List<Map<String, Object>> results = resContent.get("results") instanceof List<?> list
                ? (List<Map<String, Object>>) list
                : List.of();
        String clinicalSummary = resContent.get("clinicalSummary") != null
                ? String.valueOf(resContent.get("clinicalSummary"))
                : null;
        boolean hasCritical = Boolean.TRUE.equals(resContent.get("hasCriticalValue"));

        String impression = pathContent.get("impression") != null
                ? String.valueOf(pathContent.get("impression"))
                : null;
        String verifiedBy = item.pathologyReportEntry() != null && item.pathologyReportEntry().author() != null
                ? item.pathologyReportEntry().author().staffId()
                : null;

        UUID docId = item.documentId();
        if (docId == null && resContent.get("documentId") != null) {
            try {
                docId = UUID.fromString(String.valueOf(resContent.get("documentId")));
            } catch (Exception ignored) {
            }
        }
        String docName = item.documentFileName() != null
                ? item.documentFileName()
                : (resContent.get("documentFileName") != null ? String.valueOf(resContent.get("documentFileName")) : null);

        return new VerifiedDiagnosticSummary(
                item.orderEntryId(),
                item.encounterId(),
                item.requestedItem(),
                item.orderKind(),
                item.priority(),
                item.orderedAt(),
                item.pathologyReportEntry() != null ? item.pathologyReportEntry().recordedAt() : null,
                verifiedBy,
                clinicalSummary,
                impression,
                hasCritical,
                results,
                docId,
                docName
        );
    }
}
