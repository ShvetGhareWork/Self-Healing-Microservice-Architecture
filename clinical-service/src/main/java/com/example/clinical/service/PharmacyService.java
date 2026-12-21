package com.example.clinical.service;

import com.example.clinical.domain.entity.ClinicalEncounter;
import com.example.clinical.domain.entity.ClinicalEntry;
import com.example.clinical.domain.entity.MedicationAdministration;
import com.example.clinical.domain.entity.MedicineCatalog;
import com.example.clinical.domain.entity.PharmacyDispensation;
import com.example.clinical.domain.entity.PrescriptionItem;
import com.example.clinical.domain.enums.EntryType;
import com.example.clinical.dto.request.PharmacyDispenseRequest;
import com.example.clinical.dto.response.PharmacyWorklistItemResponse;
import com.example.clinical.exception.InvalidClinicalOperationException;
import com.example.clinical.exception.ResourceNotFoundException;
import com.example.clinical.repository.ClinicalEncounterRepository;
import com.example.clinical.repository.ClinicalEntryRepository;
import com.example.clinical.repository.MedicationAdministrationRepository;
import com.example.clinical.repository.MedicineCatalogRepository;
import com.example.clinical.repository.PharmacyDispensationRepository;
import com.example.clinical.repository.PrescriptionItemRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
public class PharmacyService {

    private final ClinicalEntryRepository entryRepository;
    private final ClinicalEncounterRepository encounterRepository;
    private final PrescriptionItemRepository prescriptionItemRepository;
    private final MedicineCatalogRepository medicineCatalogRepository;
    private final PharmacyDispensationRepository dispensationRepository;
    private final MedicationAdministrationRepository medicationAdministrationRepository;

    public PharmacyService(ClinicalEntryRepository entryRepository,
                           ClinicalEncounterRepository encounterRepository,
                           PrescriptionItemRepository prescriptionItemRepository,
                           MedicineCatalogRepository medicineCatalogRepository,
                           PharmacyDispensationRepository dispensationRepository,
                           MedicationAdministrationRepository medicationAdministrationRepository) {
        this.entryRepository = entryRepository;
        this.encounterRepository = encounterRepository;
        this.prescriptionItemRepository = prescriptionItemRepository;
        this.medicineCatalogRepository = medicineCatalogRepository;
        this.dispensationRepository = dispensationRepository;
        this.medicationAdministrationRepository = medicationAdministrationRepository;
    }

    @Transactional(readOnly = true)
    public List<PharmacyWorklistItemResponse> getPharmacyWorklist(String statusFilter) {
        List<ClinicalEntry> prescriptions = entryRepository.findByEntryTypeInOrderByRecordedAtDesc(
                List.of(EntryType.PRESCRIPTION));

        Map<UUID, Long> encounterPatientCache = new HashMap<>();
        List<PharmacyWorklistItemResponse> worklist = new ArrayList<>();

        for (ClinicalEntry entry : prescriptions) {
            Long patientId = encounterPatientCache.computeIfAbsent(entry.getEncounterId(), encId ->
                    encounterRepository.findById(encId)
                            .map(ClinicalEncounter::getPatientServiceId)
                            .orElse(null));

            List<PrescriptionItem> items = prescriptionItemRepository
                    .findByPrescriptionEntryIdOrderByItemNumberAsc(entry.getEntryId());

            for (PrescriptionItem item : items) {
                PharmacyWorklistItemResponse dto = buildWorklistItem(entry, patientId, item);
                if (statusFilter != null && !statusFilter.isBlank()
                        && !statusFilter.equalsIgnoreCase(dto.dispensationStatus())) {
                    continue;
                }
                worklist.add(dto);
            }
        }
        return worklist;
    }

    @Transactional
    public PharmacyWorklistItemResponse dispensePrescriptionItem(PharmacyDispenseRequest request,
                                                                 Long userId,
                                                                 String staffId) {
        PrescriptionItem item = prescriptionItemRepository.findById(request.prescriptionItemId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Prescription item not found: " + request.prescriptionItemId()));

        if (dispensationRepository.findByPrescriptionItemId(item.getPrescriptionItemId()).isPresent()) {
            throw new InvalidClinicalOperationException(
                    "Prescription item already dispensed: " + item.getPrescriptionItemId());
        }

        ClinicalEntry entry = entryRepository.findById(item.getPrescriptionEntryId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Prescription entry not found: " + item.getPrescriptionEntryId()));

        Long catalogId = request.medicineCatalogId();
        if (catalogId == null) {
            catalogId = resolveCatalogMatch(item).map(MedicineCatalog::getMedicineId).orElse(null);
        } else if (!medicineCatalogRepository.existsById(catalogId)) {
            throw new ResourceNotFoundException("Medicine catalog item not found: " + catalogId);
        }

        int qty = request.quantityDispensed() != null ? request.quantityDispensed() : 1;
        String batch = (request.batchNumber() != null && !request.batchNumber().isBlank())
                ? request.batchNumber().trim()
                : "BCH-" + Instant.now().toEpochMilli() % 100000;

        PharmacyDispensation saved = dispensationRepository.save(new PharmacyDispensation(
                item.getPrescriptionItemId(),
                entry.getEntryId(),
                entry.getEncounterId(),
                catalogId,
                qty,
                batch,
                "DISPENSED",
                request.dispensationNotes(),
                userId,
                staffId,
                Instant.now()
        ));

        Long patientId = encounterRepository.findById(entry.getEncounterId())
                .map(ClinicalEncounter::getPatientServiceId)
                .orElse(null);

        return buildWorklistItem(entry, patientId, item, Optional.of(saved));
    }

    private PharmacyWorklistItemResponse buildWorklistItem(ClinicalEntry entry, Long patientId, PrescriptionItem item) {
        Optional<PharmacyDispensation> dispOpt = dispensationRepository.findByPrescriptionItemId(item.getPrescriptionItemId());
        return buildWorklistItem(entry, patientId, item, dispOpt);
    }

    private PharmacyWorklistItemResponse buildWorklistItem(ClinicalEntry entry,
                                                             Long patientId,
                                                             PrescriptionItem item,
                                                             Optional<PharmacyDispensation> dispOpt) {
        Optional<MedicineCatalog> catalogOpt = dispOpt
                .map(PharmacyDispensation::getMedicineCatalogId)
                .flatMap(medicineCatalogRepository::findById)
                .or(() -> resolveCatalogMatch(item));

        List<MedicationAdministration> admins = medicationAdministrationRepository
                .findByPrescriptionItemId(item.getPrescriptionItemId());

        String status = dispOpt.map(PharmacyDispensation::getStatus).orElse("PENDING");
        Instant lastAdminAt = admins.stream()
                .map(MedicationAdministration::getAdministeredAt)
                .max(Instant::compareTo)
                .orElse(null);

        return new PharmacyWorklistItemResponse(
                item.getPrescriptionItemId(),
                entry.getEntryId(),
                entry.getEncounterId(),
                patientId,
                entry.getAuthorStaffId(),
                entry.getRecordedAt(),
                item.getMedicationDisplay(),
                item.getCatalogCode(),
                item.getDoseValue(),
                item.getDoseUnit(),
                item.getRoute(),
                item.getFrequency(),
                item.getDuration(),
                catalogOpt.map(MedicineCatalog::getMedicineId).orElse(null),
                catalogOpt.map(MedicineCatalog::getName).orElse(null),
                catalogOpt.map(MedicineCatalog::getPrice).orElse(null),
                catalogOpt.map(MedicineCatalog::getPackSizeLabel).orElse(null),
                catalogOpt.map(m -> Boolean.TRUE.equals(m.getIsDiscontinued())).orElse(false),
                status,
                dispOpt.map(PharmacyDispensation::getDispensationId).orElse(null),
                dispOpt.map(PharmacyDispensation::getQuantityDispensed).orElse(null),
                dispOpt.map(PharmacyDispensation::getBatchNumber).orElse(null),
                dispOpt.map(PharmacyDispensation::getDispensedByStaffId).orElse(null),
                dispOpt.map(PharmacyDispensation::getDispensedAt).orElse(null),
                dispOpt.map(PharmacyDispensation::getDispensationNotes).orElse(null),
                admins.size(),
                lastAdminAt
        );
    }

    private Optional<MedicineCatalog> resolveCatalogMatch(PrescriptionItem item) {
        if (item.getCatalogCode() != null && !item.getCatalogCode().isBlank()) {
            try {
                Long id = Long.parseLong(item.getCatalogCode().trim());
                Optional<MedicineCatalog> byId = medicineCatalogRepository.findById(id);
                if (byId.isPresent()) {
                    return byId;
                }
            } catch (NumberFormatException ignored) {
            }
        }
        if (item.getMedicationDisplay() != null && !item.getMedicationDisplay().isBlank()) {
            List<MedicineCatalog> matches = medicineCatalogRepository
                    .searchMedicines(item.getMedicationDisplay(), PageRequest.of(0, 1));
            if (!matches.isEmpty()) {
                return Optional.of(matches.get(0));
            }
        }
        return Optional.empty();
    }
}
