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
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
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
class DoctorConsultationWorkflowTest {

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
    @DisplayName("1. Valid consultation payload accepted in workflow")
    void validConsultationWorkflowAccepted() throws Exception {
        UUID encounterId = UUID.randomUUID();
        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));

        when(clinicalEntryService.createEntry(eq(encounterId), any(EntryType.class), any()))
                .thenAnswer(inv -> {
                    EntryType type = inv.getArgument(1);
                    return new ClinicalEntry(
                            UUID.randomUUID(), encounterId, type, 201L, "DOC-01", AuthorRole.DOCTOR,
                            Instant.now(), Instant.now(), null, null, null
                    );
                });

        String requestJson = """
                {
                    "consultation": {
                        "chiefComplaint": "Persistent dry cough",
                        "historyOfPresentIllness": "Started 4 days ago",
                        "relevantHistory": "No allergies"
                    },
                    "findings": {
                        "clinicalFindings": "Mild pharyngeal erythema",
                        "examinationNotes": "Lungs clear"
                    },
                    "diagnosis": {
                        "diagnosis": "Acute Bronchitis",
                        "clinicalReasoning": "Viral presentation"
                    },
                    "followUp": {
                        "instructions": "Hydration and rest",
                        "interval": "7 days"
                    }
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/consultation-workflow")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.encounterId").value(encounterId.toString()))
                .andExpect(jsonPath("$.patientId").value(1001))
                .andExpect(jsonPath("$.entries.length()").value(4));
    }

    @Test
    @DisplayName("2. Missing required consultation field rejected with 400 Bad Request")
    void missingRequiredConsultationFieldRejected() throws Exception {
        UUID encounterId = UUID.randomUUID();
        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));

        // Missing chiefComplaint in CONSULTATION entry
        String requestJson = """
                {
                    "type": "CONSULTATION",
                    "content": {
                        "historyOfPresentIllness": "Fever for 2 days"
                    }
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/entries")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_OPERATION"));
    }

    @Test
    @DisplayName("3. Doctor can create individual consultation entries")
    void doctorCanCreateConsultationEntries() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID entryId = UUID.randomUUID();

        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));
        when(clinicalEntryService.createEntry(eq(encounterId), eq(EntryType.CONSULTATION), any()))
                .thenReturn(new ClinicalEntry(
                        entryId, encounterId, EntryType.CONSULTATION, 201L, "DOC-01", AuthorRole.DOCTOR,
                        Instant.now(), Instant.now(), null, null, null
                ));

        String requestJson = """
                {
                    "type": "CONSULTATION",
                    "content": {
                        "chiefComplaint": "Severe headache"
                    }
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/entries")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.entryId").value(entryId.toString()))
                .andExpect(jsonPath("$.type").value("CONSULTATION"))
                .andExpect(jsonPath("$.author.role").value("DOCTOR"));
    }

    @Test
    @DisplayName("4. Nurse cannot create doctor consultation workflow entries")
    void nurseCannotExecuteDoctorConsultationWorkflow() throws Exception {
        UUID encounterId = UUID.randomUUID();

        String requestJson = """
                {
                    "consultation": {
                        "chiefComplaint": "Attempted nurse entry"
                    }
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/consultation-workflow")
                        .header("Authorization", "Bearer " + nurseToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("5. Empty consultation workflow request rejected with 400")
    void emptyConsultationWorkflowRejected() throws Exception {
        UUID encounterId = UUID.randomUUID();

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/consultation-workflow")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_OPERATION"));
    }

    @Test
    @DisplayName("6. Existing correction mechanism still works for consultation entries")
    void correctionMechanismWorksForConsultationEntry() throws Exception {
        UUID rootEntryId = UUID.randomUUID();
        UUID correctionId = UUID.randomUUID();
        UUID encounterId = UUID.randomUUID();

        ClinicalEntry rootEntry = new ClinicalEntry(
                rootEntryId, encounterId, EntryType.CONSULTATION, 201L, "DOC-01", AuthorRole.DOCTOR,
                Instant.now().minusSeconds(60), Instant.now().minusSeconds(60), null, null, null
        );

        ClinicalEntry correctionEntry = new ClinicalEntry(
                correctionId, encounterId, EntryType.CONSULTATION, 201L, "DOC-01", AuthorRole.DOCTOR,
                Instant.now(), Instant.now(), rootEntryId, rootEntryId, "Updated chief complaint"
        );

        when(clinicalEntryService.getEntry(rootEntryId)).thenReturn(rootEntry);
        when(clinicalEntryService.appendCorrection(eq(rootEntryId), eq(rootEntryId), eq("Updated chief complaint"), any()))
                .thenReturn(correctionEntry);
        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));
        when(clinicalEntryService.getGenericContent(correctionId))
                .thenReturn(java.util.Optional.of(new com.example.clinical.domain.entity.ClinicalEntryContent(correctionId, "{\"chiefComplaint\":\"Severe migraine headache\"}")));

        String requestJson = """
                {
                    "expectedHeadEntryId": "%s",
                    "correctionReason": "Updated chief complaint",
                    "content": {
                        "chiefComplaint": "Severe migraine headache"
                    }
                }
                """.formatted(rootEntryId);

        mockMvc.perform(post("/clinical/v1/entries/" + rootEntryId + "/corrections")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.entryId").value(correctionId.toString()))
                .andExpect(jsonPath("$.correctionRootEntryId").value(rootEntryId.toString()))
                .andExpect(jsonPath("$.supersedesEntryId").value(rootEntryId.toString()));
    }
}
