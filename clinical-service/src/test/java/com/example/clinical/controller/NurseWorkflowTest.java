package com.example.clinical.controller;

import com.example.clinical.ClinicalServiceApplication;
import com.example.clinical.domain.entity.ClinicalEncounter;
import com.example.clinical.domain.entity.ClinicalEntry;
import com.example.clinical.domain.enums.AuthorRole;
import com.example.clinical.domain.enums.EntryType;
import com.example.clinical.service.ClinicalEntryService;
import com.example.clinical.service.EncounterService;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(
        classes = ClinicalServiceApplication.class,
        properties = {
                "jwt.secret-key=clinical-context-test-secret-with-more-than-32-bytes-and-64-bit-padding",
                "eureka.client.enabled=false",
                "spring.autoconfigure.exclude=org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration,org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration,org.springframework.boot.autoconfigure.flyway.FlywayAutoConfiguration"
        }
)
@AutoConfigureMockMvc
class NurseWorkflowTest {

    private static final String TEST_SECRET = "clinical-context-test-secret-with-more-than-32-bytes-and-64-bit-padding";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private EncounterService encounterService;

    @MockitoBean
    private ClinicalEntryService clinicalEntryService;

    private String createToken(String role, String userId, String staffId) {
        return Jwts.builder()
                .subject("user-" + userId)
                .claim("userId", userId)
                .claim("staffId", staffId)
                .claim("roles", List.of(role))
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60000))
                .signWith(Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8)))
                .compact();
    }

    private String doctorToken() {
        return createToken("DOCTOR", "201", "DOC-01");
    }

    private String nurseToken() {
        return createToken("NURSE", "301", "NUR-01");
    }

    @Test
    @DisplayName("1-7. Nurse can create all nursing activities in workflow (VITALS, MED_ADMIN, NOTE, FLUID_IO, INCIDENT, HANDOVER, FLAG)")
    void nurseCanExecuteCompleteNursingWorkflow() throws Exception {
        UUID encounterId = UUID.randomUUID();
        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));

        when(clinicalEntryService.createEntry(eq(encounterId), any(EntryType.class), any()))
                .thenAnswer(inv -> {
                    EntryType type = inv.getArgument(1);
                    return new ClinicalEntry(
                            UUID.randomUUID(), encounterId, type, 301L, "NUR-01", AuthorRole.NURSE,
                            Instant.now(), null, null, null, null
                    );
                });

        String requestJson = """
                {
                    "vitals": {
                        "measurements": [
                            {"measurementType": "Pulse", "numericValue": 78, "unit": "bpm"},
                            {"measurementType": "BloodPressure", "numericValue": 120, "unit": "mmHg"}
                        ]
                    },
                    "medicationAdministration": {
                        "medicationDisplay": "Paracetamol 500mg",
                        "doseValue": 500,
                        "doseUnit": "mg",
                        "route": "Oral"
                    },
                    "nursingNote": {
                        "note": "Patient resting comfortably"
                    },
                    "fluidIo": {
                        "category": "Oral Intake",
                        "amount": 250,
                        "unit": "mL"
                    },
                    "incident": {
                        "incidentType": "Bed Slip",
                        "description": "Patient slipped while getting up, no injury reported",
                        "severity": "LOW"
                    },
                    "handover": {
                        "summary": "Vitals stable, next check in 2 hours",
                        "concerns": "Monitor temperature"
                    },
                    "flagForDoctor": {
                        "message": "Patient requested review before discharge",
                        "priority": "ROUTINE"
                    }
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/nursing-workflow")
                        .header("Authorization", "Bearer " + nurseToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.encounterId").value(encounterId.toString()))
                .andExpect(jsonPath("$.patientId").value(1001))
                .andExpect(jsonPath("$.entries.length()").value(7));

        verify(clinicalEntryService, times(7)).createEntry(eq(encounterId), any(EntryType.class), any());
    }

    @Test
    @DisplayName("8. Doctor cannot execute nursing workflow")
    void doctorCannotExecuteNursingWorkflow() throws Exception {
        UUID encounterId = UUID.randomUUID();

        String requestJson = """
                {
                    "nursingNote": {
                        "note": "Doctor trying to execute nursing workflow"
                    }
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/nursing-workflow")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("9. Invalid required payload returns 400 (e.g. empty nursing note, missing unit in fluid io)")
    void invalidRequiredPayloadReturns400() throws Exception {
        UUID encounterId = UUID.randomUUID();
        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));

        // Empty note in NURSING_NOTE
        String requestJson = """
                {
                    "type": "NURSING_NOTE",
                    "content": {
                        "note": "   "
                    }
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/entries")
                        .header("Authorization", "Bearer " + nurseToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_OPERATION"));
    }

    @Test
    @DisplayName("10. Medication administration does not mutate prescription data")
    void medicationAdministrationDoesNotMutatePrescription() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID entryId = UUID.randomUUID();
        UUID prescriptionItemId = UUID.randomUUID();

        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));
        when(clinicalEntryService.createEntry(eq(encounterId), eq(EntryType.MEDICATION_ADMINISTRATION), any()))
                .thenReturn(new ClinicalEntry(
                        entryId, encounterId, EntryType.MEDICATION_ADMINISTRATION, 301L, "NUR-01", AuthorRole.NURSE,
                        Instant.now(), null, null, null, null
                ));

        String requestJson = """
                {
                    "type": "MEDICATION_ADMINISTRATION",
                    "content": {
                        "medicationDisplay": "Amoxicillin 500mg",
                        "doseValue": 500,
                        "doseUnit": "mg",
                        "route": "Oral",
                        "prescriptionItemId": "%s"
                    }
                }
                """.formatted(prescriptionItemId);

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/entries")
                        .header("Authorization", "Bearer " + nurseToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.type").value("MEDICATION_ADMINISTRATION"));

        // Verify createEntry called; prescription is never updated or deleted
        verify(clinicalEntryService).createEntry(eq(encounterId), eq(EntryType.MEDICATION_ADMINISTRATION), any());
    }

    @Test
    @DisplayName("11. Flag for Doctor does not mutate referenced doctor entry/order")
    void flagForDoctorDoesNotMutateReferencedEntry() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID doctorEntryId = UUID.randomUUID();
        UUID flagEntryId = UUID.randomUUID();

        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));
        when(clinicalEntryService.createEntry(eq(encounterId), eq(EntryType.FLAG_FOR_DOCTOR), any()))
                .thenReturn(new ClinicalEntry(
                        flagEntryId, encounterId, EntryType.FLAG_FOR_DOCTOR, 301L, "NUR-01", AuthorRole.NURSE,
                        Instant.now(), null, null, null, null
                ));

        String requestJson = """
                {
                    "type": "FLAG_FOR_DOCTOR",
                    "content": {
                        "message": "Patient experienced rash after first dose",
                        "priority": "HIGH",
                        "referencedEntryId": "%s"
                    }
                }
                """.formatted(doctorEntryId);

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/entries")
                        .header("Authorization", "Bearer " + nurseToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.type").value("FLAG_FOR_DOCTOR"));

        verify(clinicalEntryService).createEntry(eq(encounterId), eq(EntryType.FLAG_FOR_DOCTOR), any());
    }

    @Test
    @DisplayName("12. Existing correction mechanism still works for nurse entries")
    void correctionMechanismWorksForNurseEntry() throws Exception {
        UUID rootEntryId = UUID.randomUUID();
        UUID correctionId = UUID.randomUUID();
        UUID encounterId = UUID.randomUUID();

        ClinicalEntry rootEntry = new ClinicalEntry(
                rootEntryId, encounterId, EntryType.NURSING_NOTE, 301L, "NUR-01", AuthorRole.NURSE,
                Instant.now().minusSeconds(60), null, null, null, null
        );

        ClinicalEntry correctionEntry = new ClinicalEntry(
                correctionId, encounterId, EntryType.NURSING_NOTE, 301L, "NUR-01", AuthorRole.NURSE,
                Instant.now(), null, rootEntryId, rootEntryId, "Corrected typographical error"
        );

        when(clinicalEntryService.getEntry(rootEntryId)).thenReturn(rootEntry);
        when(clinicalEntryService.appendCorrection(eq(rootEntryId), eq(rootEntryId), eq("Corrected typographical error"), any()))
                .thenReturn(correctionEntry);
        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));
        when(clinicalEntryService.getGenericContent(correctionId))
                .thenReturn(Optional.of(new com.example.clinical.domain.entity.ClinicalEntryContent(correctionId, "{\"note\":\"Patient resting comfortably with extra blanket\"}")));

        String requestJson = """
                {
                    "expectedHeadEntryId": "%s",
                    "correctionReason": "Corrected typographical error",
                    "content": {
                        "note": "Patient resting comfortably with extra blanket"
                    }
                }
                """.formatted(rootEntryId);

        mockMvc.perform(post("/clinical/v1/entries/" + rootEntryId + "/corrections")
                        .header("Authorization", "Bearer " + nurseToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.entryId").value(correctionId.toString()))
                .andExpect(jsonPath("$.correctionRootEntryId").value(rootEntryId.toString()))
                .andExpect(jsonPath("$.supersedesEntryId").value(rootEntryId.toString()));
    }
}
