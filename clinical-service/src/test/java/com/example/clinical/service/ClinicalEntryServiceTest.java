package com.example.clinical.service;

import com.example.clinical.domain.entity.ClinicalEntry;
import com.example.clinical.domain.entity.ClinicalEntryContent;
import com.example.clinical.domain.entity.ClinicalOrder;
import com.example.clinical.domain.entity.MedicationAdministration;
import com.example.clinical.domain.entity.Prescription;
import com.example.clinical.domain.entity.PrescriptionItem;
import com.example.clinical.domain.entity.VitalMeasurement;
import com.example.clinical.domain.enums.AuthorRole;
import com.example.clinical.domain.enums.EntryType;
import com.example.clinical.domain.enums.OrderKind;
import com.example.clinical.exception.InvalidClinicalOperationException;
import com.example.clinical.exception.LineageConflictException;
import com.example.clinical.exception.ResourceNotFoundException;
import com.example.clinical.exception.UnauthorizedClinicalOperationException;
import com.example.clinical.repository.ClinicalEncounterRepository;
import com.example.clinical.repository.ClinicalEntryContentRepository;
import com.example.clinical.repository.ClinicalEntryRepository;
import com.example.clinical.repository.ClinicalOrderRepository;
import com.example.clinical.repository.MedicationAdministrationRepository;
import com.example.clinical.repository.PrescriptionItemRepository;
import com.example.clinical.repository.PrescriptionRepository;
import com.example.clinical.repository.VitalMeasurementRepository;
import com.example.clinical.security.ClinicalPrincipal;
import com.example.clinical.service.payload.ClinicalEntryPayload;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ClinicalEntryServiceTest {

    @Mock
    private ClinicalEncounterRepository encounterRepository;

    @Mock
    private ClinicalEntryRepository entryRepository;

    @Mock
    private ClinicalEntryContentRepository contentRepository;

    @Mock
    private PrescriptionRepository prescriptionRepository;

    @Mock
    private PrescriptionItemRepository prescriptionItemRepository;

    @Mock
    private ClinicalOrderRepository orderRepository;

    @Mock
    private VitalMeasurementRepository vitalMeasurementRepository;

    @Mock
    private MedicationAdministrationRepository medicationAdministrationRepository;

    private ClinicalEntryService entryService;

    private final ClinicalPrincipal doctorPrincipal = new ClinicalPrincipal(
            "doctor@hospital.com", "201", "DOC-01", Set.of("DOCTOR")
    );

    private final ClinicalPrincipal nursePrincipal = new ClinicalPrincipal(
            "nurse@hospital.com", "301", "NURSE-01", Set.of("NURSE")
    );

    private final ClinicalPrincipal adminPrincipal = new ClinicalPrincipal(
            "admin@hospital.com", "401", "ADMIN-01", Set.of("ADMIN")
    );

    private final ClinicalPrincipal patientPrincipal = new ClinicalPrincipal(
            "patient@hospital.com", "501", "PATIENT-01", Set.of("PATIENT")
    );

    private final ClinicalPrincipal labTechPrincipal = new ClinicalPrincipal(
            "lab@hospital.com", "601", "LAB-01", Set.of("LAB_TECHNICIAN")
    );

    @BeforeEach
    void setUp() {
        this.entryService = new ClinicalEntryService(
                encounterRepository, entryRepository, contentRepository,
                prescriptionRepository, prescriptionItemRepository, orderRepository,
                vitalMeasurementRepository, medicationAdministrationRepository
        );
        org.mockito.Mockito.lenient().when(entryRepository.save(any(ClinicalEntry.class))).thenAnswer(inv -> {
            ClinicalEntry e = inv.getArgument(0);
            return new ClinicalEntry(
                    e.getEntryId() != null ? e.getEntryId() : UUID.randomUUID(),
                    e.getEncounterId(),
                    e.getEntryType(),
                    e.getAuthorUserId(),
                    e.getAuthorStaffId(),
                    e.getAuthorRole(),
                    e.getRecordedAt(),
                    e.getAttestedAt(),
                    e.getCorrectionRootEntryId(),
                    e.getSupersedesEntryId(),
                    e.getCorrectionReason()
            );
        });
    }

    // ==========================================
    // 1. Role Authorization Matrix
    // ==========================================

    @Test
    @DisplayName("Doctor creating doctor entry type is allowed and sets attestedAt")
    void doctorAllowedDoctorEntry() {
        UUID encounterId = UUID.randomUUID();
        when(encounterRepository.existsById(encounterId)).thenReturn(true);

        ClinicalEntry result = entryService.createEntry(
                encounterId,
                EntryType.SOAP_NOTE,
                new ClinicalEntryPayload.GenericContentPayload("{\"s\":\"subjective\"}"),
                doctorPrincipal
        );

        assertNotNull(result);
        assertEquals(EntryType.SOAP_NOTE, result.getEntryType());
        assertEquals(201L, result.getAuthorUserId());
        assertEquals("DOC-01", result.getAuthorStaffId());
        assertEquals(AuthorRole.DOCTOR, result.getAuthorRole());
        assertNotNull(result.getAttestedAt());
        assertEquals(result.getRecordedAt(), result.getAttestedAt());
        verify(contentRepository).save(any(ClinicalEntryContent.class));
    }

    @Test
    @DisplayName("Nurse creating nurse entry type is allowed and has attestedAt = null")
    void nurseAllowedNurseEntry() {
        UUID encounterId = UUID.randomUUID();
        when(encounterRepository.existsById(encounterId)).thenReturn(true);

        ClinicalEntry result = entryService.createEntry(
                encounterId,
                EntryType.NURSING_NOTE,
                new ClinicalEntryPayload.GenericContentPayload("{\"note\":\"patient resting\"}"),
                nursePrincipal
        );

        assertNotNull(result);
        assertEquals(EntryType.NURSING_NOTE, result.getEntryType());
        assertEquals(301L, result.getAuthorUserId());
        assertEquals("NURSE-01", result.getAuthorStaffId());
        assertEquals(AuthorRole.NURSE, result.getAuthorRole());
        assertNull(result.getAttestedAt());
        verify(contentRepository).save(any(ClinicalEntryContent.class));
    }

    @Test
    @DisplayName("Doctor attempting to create nurse entry type is rejected with 403 exception")
    void doctorRejectedNurseEntry() {
        UUID encounterId = UUID.randomUUID();
        when(encounterRepository.existsById(encounterId)).thenReturn(true);

        assertThrows(UnauthorizedClinicalOperationException.class, () ->
                entryService.createEntry(
                        encounterId,
                        EntryType.VITALS,
                        new ClinicalEntryPayload.VitalsPayload(List.of()),
                        doctorPrincipal
                )
        );
    }

    @Test
    @DisplayName("Nurse attempting to create doctor entry type is rejected with 403 exception")
    void nurseRejectedDoctorEntry() {
        UUID encounterId = UUID.randomUUID();
        when(encounterRepository.existsById(encounterId)).thenReturn(true);

        assertThrows(UnauthorizedClinicalOperationException.class, () ->
                entryService.createEntry(
                        encounterId,
                        EntryType.DIAGNOSIS,
                        new ClinicalEntryPayload.GenericContentPayload("{\"dx\":\"flu\"}"),
                        nursePrincipal
                )
        );
    }

    @Test
    @DisplayName("Non-clinical roles (ADMIN, PATIENT, LAB_TECHNICIAN) are rejected")
    void nonClinicalRolesRejected() {
        UUID encounterId = UUID.randomUUID();
        when(encounterRepository.existsById(encounterId)).thenReturn(true);

        var payload = new ClinicalEntryPayload.GenericContentPayload("{}");

        assertThrows(UnauthorizedClinicalOperationException.class, () ->
                entryService.createEntry(encounterId, EntryType.SOAP_NOTE, payload, adminPrincipal));

        assertThrows(UnauthorizedClinicalOperationException.class, () ->
                entryService.createEntry(encounterId, EntryType.SOAP_NOTE, payload, patientPrincipal));

        assertThrows(UnauthorizedClinicalOperationException.class, () ->
                entryService.createEntry(encounterId, EntryType.SOAP_NOTE, payload, labTechPrincipal));
    }

    // ==========================================
    // 2. Specialized Payload Persistence
    // ==========================================

    @Test
    @DisplayName("Prescription entry creates prescription header and prescription items atomically")
    void prescriptionPersistence() {
        UUID encounterId = UUID.randomUUID();
        when(encounterRepository.existsById(encounterId)).thenReturn(true);

        var item = new ClinicalEntryPayload.PrescriptionItemCommand(
                1, "Amoxicillin 500mg", "AMOX", new BigDecimal("500.00"), "mg", "oral", "TID", "7 days"
        );
        var payload = new ClinicalEntryPayload.PrescriptionPayload(List.of(item));

        ClinicalEntry entry = entryService.createEntry(encounterId, EntryType.PRESCRIPTION, payload, doctorPrincipal);

        verify(prescriptionRepository).save(any(Prescription.class));
        verify(prescriptionItemRepository).save(any(PrescriptionItem.class));
    }

    @Test
    @DisplayName("Clinical order entry creates clinical_order detail")
    void clinicalOrderPersistence() {
        UUID encounterId = UUID.randomUUID();
        when(encounterRepository.existsById(encounterId)).thenReturn(true);

        var payload = new ClinicalEntryPayload.ClinicalOrderPayload(
                OrderKind.LAB, "Lipid Panel", "LIPID", "ROUTINE", "Annual checkup", "{}"
        );

        entryService.createEntry(encounterId, EntryType.LAB_ORDER, payload, doctorPrincipal);
        verify(orderRepository).save(any(ClinicalOrder.class));
    }

    @Test
    @DisplayName("Vitals entry creates vital_measurement rows")
    void vitalsPersistence() {
        UUID encounterId = UUID.randomUUID();
        when(encounterRepository.existsById(encounterId)).thenReturn(true);

        var measurement = new ClinicalEntryPayload.VitalMeasurementCommand(
                "Blood Pressure", new BigDecimal("120.00"), "mmHg", Instant.now()
        );
        var payload = new ClinicalEntryPayload.VitalsPayload(List.of(measurement));

        entryService.createEntry(encounterId, EntryType.VITALS, payload, nursePrincipal);
        verify(vitalMeasurementRepository).save(any(VitalMeasurement.class));
    }

    @Test
    @DisplayName("Medication administration entry creates medication_administration detail")
    void medicationAdministrationPersistence() {
        UUID encounterId = UUID.randomUUID();
        when(encounterRepository.existsById(encounterId)).thenReturn(true);

        var payload = new ClinicalEntryPayload.MedicationAdministrationPayload(
                UUID.randomUUID(), "Paracetamol", new BigDecimal("500.00"), "mg", "oral", Instant.now()
        );

        entryService.createEntry(encounterId, EntryType.MEDICATION_ADMINISTRATION, payload, nursePrincipal);
        verify(medicationAdministrationRepository).save(any(MedicationAdministration.class));
    }

    @Test
    @DisplayName("Nurse FLAG_FOR_DOCTOR creates normal nurse entry and does not mutate doctor order")
    void flagForDoctorCreatesNurseEntry() {
        UUID encounterId = UUID.randomUUID();
        when(encounterRepository.existsById(encounterId)).thenReturn(true);

        var payload = new ClinicalEntryPayload.GenericContentPayload("{\"concern\":\"High BP noticed after med\"}");
        ClinicalEntry flagEntry = entryService.createEntry(encounterId, EntryType.FLAG_FOR_DOCTOR, payload, nursePrincipal);

        assertEquals(EntryType.FLAG_FOR_DOCTOR, flagEntry.getEntryType());
        assertEquals(AuthorRole.NURSE, flagEntry.getAuthorRole());
        verify(contentRepository).save(any(ClinicalEntryContent.class));
    }

    // ==========================================
    // 3. Correction Lineage
    // ==========================================

    @Test
    @DisplayName("Same author correction succeeds, creating new entry and linking root and predecessor")
    void sameAuthorCorrectionSuccess() {
        UUID encounterId = UUID.randomUUID();
        UUID rootEntryId = UUID.randomUUID();
        Instant originalTime = Instant.now().minusSeconds(3600);

        ClinicalEntry rootEntry = new ClinicalEntry(
                rootEntryId, encounterId, EntryType.SOAP_NOTE, 201L, "DOC-01",
                AuthorRole.DOCTOR, originalTime, originalTime, null, null, null
        );

        when(entryRepository.findById(rootEntryId)).thenReturn(Optional.of(rootEntry));
        when(entryRepository.existsBySupersedesEntryId(rootEntryId)).thenReturn(false);

        var payload = new ClinicalEntryPayload.GenericContentPayload("{\"s\":\"corrected subjective\"}");
        ClinicalEntry correction = entryService.appendCorrection(
                rootEntryId, rootEntryId, "Transcribed note incorrectly", payload, doctorPrincipal
        );

        assertNotNull(correction);
        assertEquals(rootEntryId, correction.getCorrectionRootEntryId());
        assertEquals(rootEntryId, correction.getSupersedesEntryId());
        assertEquals("Transcribed note incorrectly", correction.getCorrectionReason());
        assertEquals(201L, correction.getAuthorUserId());
        assertEquals(AuthorRole.DOCTOR, correction.getAuthorRole());
        verify(contentRepository).save(any(ClinicalEntryContent.class));
    }

    @Test
    @DisplayName("Different author attempting correction is rejected with 403 exception")
    void differentAuthorCorrectionRejected() {
        UUID encounterId = UUID.randomUUID();
        UUID rootEntryId = UUID.randomUUID();
        Instant originalTime = Instant.now().minusSeconds(3600);

        // Root was authored by user 201 (Doctor A)
        ClinicalEntry rootEntry = new ClinicalEntry(
                rootEntryId, encounterId, EntryType.SOAP_NOTE, 201L, "DOC-01",
                AuthorRole.DOCTOR, originalTime, originalTime, null, null, null
        );

        when(entryRepository.findById(rootEntryId)).thenReturn(Optional.of(rootEntry));

        // Caller is Doctor B (userId 202)
        ClinicalPrincipal doctorB = new ClinicalPrincipal("docb@hospital.com", "202", "DOC-02", Set.of("DOCTOR"));

        var payload = new ClinicalEntryPayload.GenericContentPayload("{}");
        assertThrows(UnauthorizedClinicalOperationException.class, () ->
                entryService.appendCorrection(rootEntryId, rootEntryId, "Fixing note", payload, doctorB)
        );
    }

    @Test
    @DisplayName("Stale expected head is rejected with LineageConflictException (409)")
    void staleExpectedHeadRejected() {
        UUID encounterId = UUID.randomUUID();
        UUID rootEntryId = UUID.randomUUID();
        Instant originalTime = Instant.now().minusSeconds(3600);

        ClinicalEntry rootEntry = new ClinicalEntry(
                rootEntryId, encounterId, EntryType.SOAP_NOTE, 201L, "DOC-01",
                AuthorRole.DOCTOR, originalTime, originalTime, null, null, null
        );

        when(entryRepository.findById(rootEntryId)).thenReturn(Optional.of(rootEntry));
        // Simulate that rootEntryId has already been superseded by a prior correction
        when(entryRepository.existsBySupersedesEntryId(rootEntryId)).thenReturn(true);

        var payload = new ClinicalEntryPayload.GenericContentPayload("{}");
        assertThrows(LineageConflictException.class, () ->
                entryService.appendCorrection(rootEntryId, rootEntryId, "Stale correction attempt", payload, doctorPrincipal)
        );
    }

    @Test
    @DisplayName("Blank correction reason is rejected with InvalidClinicalOperationException")
    void blankCorrectionReasonRejected() {
        UUID rootEntryId = UUID.randomUUID();
        var payload = new ClinicalEntryPayload.GenericContentPayload("{}");

        assertThrows(InvalidClinicalOperationException.class, () ->
                entryService.appendCorrection(rootEntryId, rootEntryId, "   ", payload, doctorPrincipal)
        );
    }
}
