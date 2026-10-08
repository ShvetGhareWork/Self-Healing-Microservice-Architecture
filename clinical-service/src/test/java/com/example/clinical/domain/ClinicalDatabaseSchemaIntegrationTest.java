package com.example.clinical.domain;

import com.example.clinical.ClinicalServiceApplication;
import com.example.clinical.domain.entity.ClinicalEncounter;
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
import com.example.clinical.repository.ClinicalEncounterRepository;
import com.example.clinical.repository.ClinicalEntryContentRepository;
import com.example.clinical.repository.ClinicalEntryRepository;
import com.example.clinical.repository.ClinicalOrderRepository;
import com.example.clinical.repository.MedicationAdministrationRepository;
import com.example.clinical.repository.PrescriptionItemRepository;
import com.example.clinical.repository.PrescriptionRepository;
import com.example.clinical.repository.VitalMeasurementRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(classes = ClinicalServiceApplication.class)
@TestPropertySource(properties = {
        "jwt.secret-key=clinical-context-test-secret-with-more-than-32-bytes-and-64-bit-padding",
        "eureka.client.enabled=false",
        "spring.datasource.url=jdbc:postgresql://localhost:7777/heal_clinical",
        "spring.datasource.username=postgres",
        "spring.datasource.password=shvetpass",
        "spring.flyway.enabled=true"
})
class ClinicalDatabaseSchemaIntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ClinicalEncounterRepository encounterRepository;

    @Autowired
    private ClinicalEntryRepository entryRepository;

    @Autowired
    private ClinicalEntryContentRepository contentRepository;

    @Autowired
    private PrescriptionRepository prescriptionRepository;

    @Autowired
    private PrescriptionItemRepository prescriptionItemRepository;

    @Autowired
    private ClinicalOrderRepository orderRepository;

    @Autowired
    private VitalMeasurementRepository vitalMeasurementRepository;

    @Autowired
    private MedicationAdministrationRepository medicationAdministrationRepository;

    @Test
    @DisplayName("Flyway creates all 8 clinical domain tables in heal_clinical")
    void flywayCreatesAllDomainTables() {
        List<String> expectedTables = List.of(
                "clinical_encounter",
                "clinical_entry",
                "clinical_entry_content",
                "prescription",
                "prescription_item",
                "clinical_order",
                "vital_measurement",
                "medication_administration"
        );

        for (String table : expectedTables) {
            Integer count = jdbcTemplate.queryForObject(
                    "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ?",
                    Integer.class,
                    table
            );
            assertNotNull(count);
            assertEquals(1, count, "Table " + table + " must exist in heal_clinical");
        }
    }

    @Test
    @DisplayName("Verify flyway_schema_history has V1 recorded and successful")
    void flywayHistoryRecorded() {
        Integer successCount = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM flyway_schema_history WHERE version = '1' AND success = true",
                Integer.class
        );
        assertNotNull(successCount);
        assertEquals(1, successCount, "Flyway schema history must have version 1 successfully applied");
    }

    @Test
    @Transactional
    @DisplayName("Encounter and Entry entities persist and load cleanly")
    void persistAndQueryEncounterAndEntry() {
        Instant now = Instant.now();
        ClinicalEncounter encounter = new ClinicalEncounter(
                1001L,
                "[{\"system\":\"appointment\",\"id\":\"apt-123\"}]",
                201L,
                "DOC-01",
                now
        );
        ClinicalEncounter savedEncounter = encounterRepository.save(encounter);
        assertNotNull(savedEncounter.getEncounterId());
        assertEquals(1001L, savedEncounter.getPatientServiceId());

        ClinicalEntry entry = new ClinicalEntry(
                savedEncounter.getEncounterId(),
                EntryType.CONSULTATION,
                201L,
                "DOC-01",
                AuthorRole.DOCTOR,
                now,
                now,
                null,
                null,
                null
        );
        ClinicalEntry savedEntry = entryRepository.save(entry);
        assertNotNull(savedEntry.getEntryId());
        assertEquals(EntryType.CONSULTATION, savedEntry.getEntryType());

        Optional<ClinicalEntry> foundEntry = entryRepository.findById(savedEntry.getEntryId());
        assertTrue(foundEntry.isPresent());
        assertEquals(201L, foundEntry.get().getAuthorUserId());
    }

    @Test
    @Transactional
    @DisplayName("Specialized child entities persist and load cleanly")
    void persistAndQuerySpecializedChildEntities() {
        Instant now = Instant.now();
        ClinicalEncounter encounter = encounterRepository.save(
                new ClinicalEncounter(1002L, null, 201L, "DOC-01", now)
        );

        // 1. Generic Content
        ClinicalEntry contentEntry = entryRepository.save(new ClinicalEntry(
                encounter.getEncounterId(), EntryType.SOAP_NOTE, 201L, "DOC-01",
                AuthorRole.DOCTOR, now, now, null, null, null
        ));
        contentRepository.save(new ClinicalEntryContent(contentEntry.getEntryId(), "{\"soap\":\"note\"}"));
        assertTrue(contentRepository.findById(contentEntry.getEntryId()).isPresent());

        // 2. Prescription & Item
        ClinicalEntry rxEntry = entryRepository.save(new ClinicalEntry(
                encounter.getEncounterId(), EntryType.PRESCRIPTION, 201L, "DOC-01",
                AuthorRole.DOCTOR, now, now, null, null, null
        ));
        prescriptionRepository.save(new Prescription(rxEntry.getEntryId()));
        PrescriptionItem item = prescriptionItemRepository.save(new PrescriptionItem(
                rxEntry.getEntryId(), 1, "Paracetamol 500mg", "RX-01",
                new BigDecimal("500.00"), "mg", "oral", "TID", "5 days"
        ));
        assertNotNull(item.getPrescriptionItemId());

        // 3. Clinical Order
        ClinicalEntry orderEntry = entryRepository.save(new ClinicalEntry(
                encounter.getEncounterId(), EntryType.LAB_ORDER, 201L, "DOC-01",
                AuthorRole.DOCTOR, now, now, null, null, null
        ));
        orderRepository.save(new ClinicalOrder(
                orderEntry.getEntryId(), OrderKind.LAB, "Complete Blood Count",
                "LOINC-CBC", "STAT", "Fever and chills", "{\"fasting\":true}"
        ));
        assertTrue(orderRepository.findById(orderEntry.getEntryId()).isPresent());

        // 4. Vitals
        ClinicalEntry vitalsEntry = entryRepository.save(new ClinicalEntry(
                encounter.getEncounterId(), EntryType.VITALS, 301L, "NURSE-01",
                AuthorRole.NURSE, now, null, null, null, null
        ));
        VitalMeasurement vital = vitalMeasurementRepository.save(new VitalMeasurement(
                vitalsEntry.getEntryId(), "Heart Rate", new BigDecimal("72.0"), "bpm", now
        ));
        assertNotNull(vital.getMeasurementId());

        // 5. Medication Administration
        ClinicalEntry medAdminEntry = entryRepository.save(new ClinicalEntry(
                encounter.getEncounterId(), EntryType.MEDICATION_ADMINISTRATION, 301L, "NURSE-01",
                AuthorRole.NURSE, now, null, null, null, null
        ));
        medicationAdministrationRepository.save(new MedicationAdministration(
                medAdminEntry.getEntryId(), item.getPrescriptionItemId(), "Paracetamol 500mg",
                new BigDecimal("500.00"), "mg", "oral", now
        ));
        assertTrue(medicationAdministrationRepository.findById(medAdminEntry.getEntryId()).isPresent());
    }

    @Test
    @DisplayName("Partial unique index prevents branching corrections (duplicate supersedes_entry_id)")
    void duplicateSupersedesEntryIdIsRejected() {
        Instant now = Instant.now();
        ClinicalEncounter encounter = encounterRepository.save(
                new ClinicalEncounter(1003L, null, 201L, "DOC-01", now)
        );

        ClinicalEntry rootEntry = entryRepository.save(new ClinicalEntry(
                encounter.getEncounterId(), EntryType.CONSULTATION, 201L, "DOC-01",
                AuthorRole.DOCTOR, now, now, null, null, null
        ));

        // First correction: supersedes rootEntry
        ClinicalEntry correction1 = entryRepository.save(new ClinicalEntry(
                encounter.getEncounterId(), EntryType.CONSULTATION, 201L, "DOC-01",
                AuthorRole.DOCTOR, now, now, rootEntry.getEntryId(), rootEntry.getEntryId(), "Correction 1"
        ));
        assertNotNull(correction1.getEntryId());

        // Attempt second correction directly superseding the same rootEntry (branch attempt)
        assertThrows(DataIntegrityViolationException.class, () -> {
            entryRepository.save(new ClinicalEntry(
                    encounter.getEncounterId(), EntryType.CONSULTATION, 201L, "DOC-01",
                    AuthorRole.DOCTOR, now, now, rootEntry.getEntryId(), rootEntry.getEntryId(), "Illegal Branching Correction"
            ));
        });
    }

    @Test
    @DisplayName("Check constraint chk_correction_integrity rejects inconsistent correction fields")
    void invalidCorrectionIntegrityIsRejected() {
        Instant now = Instant.now();
        ClinicalEncounter encounter = encounterRepository.save(
                new ClinicalEncounter(1004L, null, 201L, "DOC-01", now)
        );

        // root provided but supersedes is null -> must fail check constraint
        assertThrows(DataIntegrityViolationException.class, () -> {
            entryRepository.save(new ClinicalEntry(
                    encounter.getEncounterId(), EntryType.CONSULTATION, 201L, "DOC-01",
                    AuthorRole.DOCTOR, now, now, UUID.randomUUID(), null, "Reason"
            ));
        });
    }

    @Test
    @DisplayName("Unique constraint uq_prescription_item_number rejects duplicate item number")
    void duplicatePrescriptionItemNumberIsRejected() {
        Instant now = Instant.now();
        ClinicalEncounter encounter = encounterRepository.save(
                new ClinicalEncounter(1005L, null, 201L, "DOC-01", now)
        );
        ClinicalEntry rxEntry = entryRepository.save(new ClinicalEntry(
                encounter.getEncounterId(), EntryType.PRESCRIPTION, 201L, "DOC-01",
                AuthorRole.DOCTOR, now, now, null, null, null
        ));
        prescriptionRepository.save(new Prescription(rxEntry.getEntryId()));

        prescriptionItemRepository.save(new PrescriptionItem(
                rxEntry.getEntryId(), 1, "Drug A", "CODE-A",
                new BigDecimal("10.0"), "mg", "oral", "daily", "7 days"
        ));

        // Duplicate item_number = 1 for same prescription
        assertThrows(DataIntegrityViolationException.class, () -> {
            prescriptionItemRepository.save(new PrescriptionItem(
                    rxEntry.getEntryId(), 1, "Drug B", "CODE-B",
                    new BigDecimal("20.0"), "mg", "oral", "daily", "7 days"
            ));
        });
    }

    @Test
    @DisplayName("Foreign key rejects child record with non-existent parent")
    void foreignKeyRejectsNonExistentParent() {
        assertThrows(DataIntegrityViolationException.class, () -> {
            entryRepository.save(new ClinicalEntry(
                    UUID.randomUUID(), EntryType.CONSULTATION, 201L, "DOC-01",
                    AuthorRole.DOCTOR, Instant.now(), Instant.now(), null, null, null
            ));
        });
    }
}
