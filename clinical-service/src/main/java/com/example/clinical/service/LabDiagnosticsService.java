package com.example.clinical.service;

import com.example.clinical.domain.entity.ClinicalEncounter;
import com.example.clinical.domain.entity.ClinicalEntry;
import com.example.clinical.domain.entity.ClinicalEntryContent;
import com.example.clinical.domain.entity.ClinicalOrder;
import com.example.clinical.domain.entity.DiagnosticReportDocument;
import com.example.clinical.domain.enums.EntryType;
import com.example.clinical.dto.response.AuthorResponse;
import com.example.clinical.dto.response.ClinicalEntryResponse;
import com.example.clinical.dto.response.DiagnosticPdfUploadResponse;
import com.example.clinical.dto.response.DiagnosticWorklistItemResponse;
import com.example.clinical.exception.ResourceNotFoundException;
import com.example.clinical.repository.ClinicalEncounterRepository;
import com.example.clinical.repository.ClinicalEntryContentRepository;
import com.example.clinical.repository.ClinicalEntryRepository;
import com.example.clinical.repository.ClinicalOrderRepository;
import com.example.clinical.repository.DiagnosticReportDocumentRepository;
import com.example.clinical.security.SecurityUtils;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class LabDiagnosticsService {

    private static final Set<EntryType> ORDER_TYPES = Set.of(
            EntryType.LAB_ORDER,
            EntryType.IMAGING_ORDER,
            EntryType.PROCEDURE_ORDER
    );

    private static final Set<EntryType> LIFECYCLE_TYPES = Set.of(
            EntryType.SPECIMEN_COLLECTION,
            EntryType.LAB_RESULT,
            EntryType.PATHOLOGY_REPORT
    );

    private final ClinicalEntryRepository entryRepository;
    private final ClinicalOrderRepository orderRepository;
    private final ClinicalEncounterRepository encounterRepository;
    private final ClinicalEntryContentRepository contentRepository;
    private final DiagnosticReportDocumentRepository documentRepository;
    private final DiagnosticPdfExtractorService pdfExtractorService;
    private final ClinicalResponseMapper responseMapper;
    private final ObjectMapper objectMapper;

    public LabDiagnosticsService(ClinicalEntryRepository entryRepository,
                                 ClinicalOrderRepository orderRepository,
                                 ClinicalEncounterRepository encounterRepository,
                                 ClinicalEntryContentRepository contentRepository,
                                 DiagnosticReportDocumentRepository documentRepository,
                                 DiagnosticPdfExtractorService pdfExtractorService,
                                 ClinicalResponseMapper responseMapper,
                                 ObjectMapper objectMapper) {
        this.entryRepository = entryRepository;
        this.orderRepository = orderRepository;
        this.encounterRepository = encounterRepository;
        this.contentRepository = contentRepository;
        this.documentRepository = documentRepository;
        this.pdfExtractorService = pdfExtractorService;
        this.responseMapper = responseMapper;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<DiagnosticWorklistItemResponse> getDiagnosticWorklist(String orderKindFilter,
                                                                      String statusFilter,
                                                                      String priorityFilter) {
        List<ClinicalEntry> orderEntries = entryRepository.findByEntryTypeInOrderByRecordedAtDesc(ORDER_TYPES);
        if (orderEntries.isEmpty()) {
            return List.of();
        }

        // Map order entry IDs -> ClinicalOrder metadata
        List<UUID> orderIds = orderEntries.stream().map(ClinicalEntry::getEntryId).toList();
        Map<UUID, ClinicalOrder> orderMap = orderRepository.findByEntryIdIn(orderIds).stream()
                .collect(Collectors.toMap(ClinicalOrder::getEntryId, o -> o));

        // Map encounter IDs -> ClinicalEncounter (for patientServiceId)
        Set<UUID> encounterIds = orderEntries.stream().map(ClinicalEntry::getEncounterId).collect(Collectors.toSet());
        Map<UUID, ClinicalEncounter> encounterMap = encounterRepository.findByEncounterIdIn(encounterIds).stream()
                .collect(Collectors.toMap(ClinicalEncounter::getEncounterId, e -> e));

        // Load all lab lifecycle entries and group by linked orderEntryId
        List<ClinicalEntry> lifecycleEntries = entryRepository.findByEntryTypeInOrderByRecordedAtDesc(LIFECYCLE_TYPES);
        List<UUID> lifecycleIds = lifecycleEntries.stream().map(ClinicalEntry::getEntryId).toList();
        Map<UUID, ClinicalEntryContent> contentMap = contentRepository.findByEntryIdIn(lifecycleIds).stream()
                .collect(Collectors.toMap(ClinicalEntryContent::getEntryId, c -> c));

        Map<UUID, ClinicalEntryResponse> latestSpecimenByOrder = new HashMap<>();
        Map<UUID, ClinicalEntryResponse> latestResultByOrder = new HashMap<>();
        Map<UUID, ClinicalEntryResponse> latestPathologyByOrder = new HashMap<>();

        for (ClinicalEntry entry : lifecycleEntries) {
            ClinicalEntryContent content = contentMap.get(entry.getEntryId());
            if (content == null || content.getContent() == null) {
                continue;
            }
            try {
                JsonNode node = objectMapper.readTree(content.getContent());
                if (!node.hasNonNull("orderEntryId")) {
                    continue;
                }
                UUID linkedOrderId = UUID.fromString(node.get("orderEntryId").asText());
                Long patientId = encounterMap.containsKey(entry.getEncounterId())
                        ? encounterMap.get(entry.getEncounterId()).getPatientServiceId()
                        : null;
                ClinicalEntryResponse mapped = responseMapper.toEntryResponse(entry, patientId);

                switch (entry.getEntryType()) {
                    case SPECIMEN_COLLECTION -> latestSpecimenByOrder.putIfAbsent(linkedOrderId, mapped);
                    case LAB_RESULT -> latestResultByOrder.putIfAbsent(linkedOrderId, mapped);
                    case PATHOLOGY_REPORT -> latestPathologyByOrder.putIfAbsent(linkedOrderId, mapped);
                    default -> {
                    }
                }
            } catch (Exception ignored) {
                // Skip entries with malformed JSON or UUID
            }
        }

        // Map order entry IDs -> latest uploaded PDF document
        Map<UUID, DiagnosticReportDocument> docByOrder = new HashMap<>();
        for (DiagnosticReportDocument doc : documentRepository.findByOrderEntryIdInOrderByUploadedAtDesc(orderIds)) {
            docByOrder.putIfAbsent(doc.getOrderEntryId(), doc);
        }

        List<DiagnosticWorklistItemResponse> results = new ArrayList<>();
        for (ClinicalEntry orderEntry : orderEntries) {
            ClinicalOrder order = orderMap.get(orderEntry.getEntryId());
            if (order == null) {
                continue;
            }
            ClinicalEncounter encounter = encounterMap.get(orderEntry.getEncounterId());
            Long patientId = encounter != null ? encounter.getPatientServiceId() : null;

            ClinicalEntryResponse specimen = latestSpecimenByOrder.get(orderEntry.getEntryId());
            ClinicalEntryResponse result = latestResultByOrder.get(orderEntry.getEntryId());
            ClinicalEntryResponse pathology = latestPathologyByOrder.get(orderEntry.getEntryId());

            String computedStatus = computeOrderStatus(specimen, result, pathology);
            String priority = order.getPriority() != null ? order.getPriority().toUpperCase() : "ROUTINE";
            String kind = order.getOrderKind().name();

            if (orderKindFilter != null && !orderKindFilter.isBlank() && !kind.equalsIgnoreCase(orderKindFilter)) {
                continue;
            }
            if (statusFilter != null && !statusFilter.isBlank() && !computedStatus.equalsIgnoreCase(statusFilter)) {
                continue;
            }
            if (priorityFilter != null && !priorityFilter.isBlank() && !priority.equalsIgnoreCase(priorityFilter)) {
                continue;
            }

            JsonNode detailsNode = null;
            if (order.getDetails() != null && !order.getDetails().isBlank()) {
                try {
                    detailsNode = objectMapper.readTree(order.getDetails());
                } catch (Exception ignored) {
                }
            }

            DiagnosticReportDocument doc = docByOrder.get(orderEntry.getEntryId());

            results.add(new DiagnosticWorklistItemResponse(
                    orderEntry.getEntryId(),
                    orderEntry.getEncounterId(),
                    patientId,
                    orderEntry.getEntryType().name(),
                    kind,
                    order.getRequestedItem(),
                    order.getCatalogCode(),
                    priority,
                    order.getIndication(),
                    computedStatus,
                    orderEntry.getRecordedAt(),
                    new AuthorResponse(
                            orderEntry.getAuthorUserId(),
                            orderEntry.getAuthorStaffId(),
                            orderEntry.getAuthorRole().name()
                    ),
                    specimen,
                    result,
                    pathology,
                    detailsNode,
                    doc != null ? doc.getDocumentId() : null,
                    doc != null ? doc.getFileName() : null
            ));
        }

        // Sort STAT first, then URGENT, then ROUTINE, then newest orderedAt
        results.sort(Comparator
                .comparingInt((DiagnosticWorklistItemResponse item) -> priorityRank(item.priority()))
                .thenComparing(DiagnosticWorklistItemResponse::orderedAt, Comparator.reverseOrder()));

        return results;
    }

    private String computeOrderStatus(ClinicalEntryResponse specimen,
                                      ClinicalEntryResponse result,
                                      ClinicalEntryResponse pathology) {
        if (pathology != null) {
            return "VERIFIED";
        }
        if (result != null) {
            return "RESULT_PENDING_REVIEW";
        }
        if (specimen != null) {
            if (specimen.content() != null) {
                JsonNode content = objectMapper.valueToTree(specimen.content());
                if (content.hasNonNull("status")
                        && "REJECTED".equalsIgnoreCase(content.get("status").asText())) {
                    return "REJECTED";
                }
            }
            return "COLLECTED";
        }
        return "ORDERED";
    }

    private int priorityRank(String priority) {
        if ("STAT".equalsIgnoreCase(priority)) return 0;
        if ("URGENT".equalsIgnoreCase(priority)) return 1;
        return 2;
    }

    @Transactional
    public DiagnosticPdfUploadResponse uploadAndExtractDocument(UUID orderEntryId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Uploaded PDF file is empty.");
        }
        ClinicalEntry orderEntry = entryRepository.findById(orderEntryId)
                .orElseThrow(() -> new ResourceNotFoundException("Diagnostic order not found: " + orderEntryId));
        ClinicalOrder order = orderRepository.findById(orderEntryId).orElse(null);

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new IllegalArgumentException("Unable to read uploaded file bytes: " + e.getMessage());
        }

        String requestedItem = order != null ? order.getRequestedItem() : "Diagnostic Study";
        DiagnosticPdfExtractorService.ExtractionResult extracted =
                pdfExtractorService.extractFromPdf(bytes, requestedItem);

        String originalName = (file.getOriginalFilename() != null && !file.getOriginalFilename().isBlank())
                ? file.getOriginalFilename()
                : "diagnostic-report.pdf";
        String contentType = (file.getContentType() != null && !file.getContentType().isBlank())
                ? file.getContentType()
                : "application/pdf";

        DiagnosticReportDocument doc = new DiagnosticReportDocument(
                orderEntryId,
                orderEntry.getEncounterId(),
                originalName,
                contentType,
                bytes.length,
                bytes,
                SecurityUtils.getAuthenticatedUserId(),
                SecurityUtils.getAuthenticatedStaffId(),
                Instant.now()
        );
        DiagnosticReportDocument saved = documentRepository.save(doc);

        return new DiagnosticPdfUploadResponse(
                saved.getDocumentId(),
                orderEntryId,
                saved.getFileName(),
                saved.getFileSize(),
                extracted.extractionSource(),
                extracted.clinicalSummary(),
                extracted.impression(),
                extracted.analytes()
        );
    }

    @Transactional(readOnly = true)
    public DiagnosticReportDocument getDocument(UUID documentId) {
        return documentRepository.findById(documentId)
                .orElseThrow(() -> new ResourceNotFoundException("Diagnostic document not found: " + documentId));
    }
}
