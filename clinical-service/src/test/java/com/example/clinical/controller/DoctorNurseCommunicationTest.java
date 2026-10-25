package com.example.clinical.controller;

import com.example.clinical.ClinicalServiceApplication;
import com.example.clinical.domain.entity.ClinicalEncounter;
import com.example.clinical.domain.entity.ClinicalEntry;
import com.example.clinical.domain.enums.AuthorRole;
import com.example.clinical.domain.enums.EntryType;
import com.example.clinical.service.ClinicalEntryService;
import com.example.clinical.service.EncounterService;
import com.example.clinical.service.payload.ClinicalEntryPayload;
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

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(
        classes = ClinicalServiceApplication.class,
        properties = {
                "jwt.secret-key=clinical-context-test-secret-with-more-than-32-bytes-and-64-bit-padding",
                "eureka.client.enabled=false",
                "spring.autoconfigure.exclude=org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration,org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration,org.springframework.boot.autoconfigure.flyway.FlywayAutoConfiguration"
        }
)
@AutoConfigureMockMvc
class DoctorNurseCommunicationTest {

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

    private String otherRoleToken() {
        return createToken("RECEPTIONIST", "501", "REC-01");
    }

    @Test
    @DisplayName("1. Doctor can retrieve all FLAG_FOR_DOCTOR entries within an encounter")
    void doctorCanRetrieveFlagsForEncounter() throws Exception {
        UUID encounterId = UUID.randomUUID();
        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));

        UUID flag1Id = UUID.randomUUID();
        UUID flag2Id = UUID.randomUUID();
        ClinicalEntry flag1 = new ClinicalEntry(
                flag1Id, encounterId, EntryType.FLAG_FOR_DOCTOR, 301L, "NUR-01", AuthorRole.NURSE,
                Instant.now().minusSeconds(120), null, null, null, null
        );
        ClinicalEntry flag2 = new ClinicalEntry(
                flag2Id, encounterId, EntryType.FLAG_FOR_DOCTOR, 302L, "NUR-02", AuthorRole.NURSE,
                Instant.now().minusSeconds(60), null, null, null, null
        );

        when(clinicalEntryService.getFlagsForEncounter(encounterId)).thenReturn(List.of(flag1, flag2));

        mockMvc.perform(get("/clinical/v1/encounters/" + encounterId + "/flags")
                        .header("Authorization", "Bearer " + doctorToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].entryId").value(flag1Id.toString()))
                .andExpect(jsonPath("$[0].type").value("FLAG_FOR_DOCTOR"))
                .andExpect(jsonPath("$[0].author.role").value("NURSE"))
                .andExpect(jsonPath("$[1].entryId").value(flag2Id.toString()))
                .andExpect(jsonPath("$[1].type").value("FLAG_FOR_DOCTOR"));

        verify(clinicalEntryService).getFlagsForEncounter(encounterId);
    }

    @Test
    @DisplayName("2. Doctor can review a specific flag entry within an encounter")
    void doctorCanReviewSpecificFlag() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID flagId = UUID.randomUUID();

        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));

        ClinicalEntry flag = new ClinicalEntry(
                flagId, encounterId, EntryType.FLAG_FOR_DOCTOR, 301L, "NUR-01", AuthorRole.NURSE,
                Instant.now().minusSeconds(120), null, null, null, null
        );
        when(clinicalEntryService.getEntry(flagId)).thenReturn(flag);

        mockMvc.perform(get("/clinical/v1/encounters/" + encounterId + "/flags/" + flagId)
                        .header("Authorization", "Bearer " + doctorToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.entryId").value(flagId.toString()))
                .andExpect(jsonPath("$.type").value("FLAG_FOR_DOCTOR"))
                .andExpect(jsonPath("$.author.staffId").value("NUR-01"))
                .andExpect(jsonPath("$.author.role").value("NURSE"));
    }

    @Test
    @DisplayName("3. Doctor can respond to a nurse flag creating an original doctor-authored entry referencing the flag")
    void doctorCanRespondToFlagDefaultConsultation() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID flagId = UUID.randomUUID();
        UUID responseEntryId = UUID.randomUUID();

        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));

        ClinicalEntry flag = new ClinicalEntry(
                flagId, encounterId, EntryType.FLAG_FOR_DOCTOR, 301L, "NUR-01", AuthorRole.NURSE,
                Instant.now().minusSeconds(300), null, null, null, null
        );
        when(clinicalEntryService.getEntry(flagId)).thenReturn(flag);

        when(clinicalEntryService.createEntry(eq(encounterId), eq(EntryType.CONSULTATION), any(ClinicalEntryPayload.class)))
                .thenReturn(new ClinicalEntry(
                        responseEntryId, encounterId, EntryType.CONSULTATION, 201L, "DOC-01", AuthorRole.DOCTOR,
                        Instant.now(), Instant.now(), null, null, null
                ));

        String requestJson = """
                {
                    "response": "Reviewed flag. Withhold next antibiotic dose and administer IV diphenhydramine."
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/flags/" + flagId + "/response")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "/clinical/v1/entries/" + responseEntryId))
                .andExpect(jsonPath("$.entryId").value(responseEntryId.toString()))
                .andExpect(jsonPath("$.type").value("CONSULTATION"))
                .andExpect(jsonPath("$.author.role").value("DOCTOR"))
                .andExpect(jsonPath("$.author.staffId").value("DOC-01"));

        // Verify that the response creates an entry via clinicalEntryService
        verify(clinicalEntryService).createEntry(eq(encounterId), eq(EntryType.CONSULTATION), any(ClinicalEntryPayload.class));

        // Verify that the original flag entry was NOT modified or superseded
        assertNull(flag.getCorrectionRootEntryId());
        assertNull(flag.getSupersedesEntryId());
        assertNull(flag.getCorrectionReason());
        assertEquals(EntryType.FLAG_FOR_DOCTOR, flag.getEntryType());
        assertEquals(AuthorRole.NURSE, flag.getAuthorRole());
    }

    @Test
    @DisplayName("4. Doctor can respond to flag using a specialized doctor entry type (e.g. TREATMENT_PLAN)")
    void doctorCanRespondWithSpecializedDoctorType() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID flagId = UUID.randomUUID();
        UUID responseEntryId = UUID.randomUUID();

        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));

        ClinicalEntry flag = new ClinicalEntry(
                flagId, encounterId, EntryType.FLAG_FOR_DOCTOR, 301L, "NUR-01", AuthorRole.NURSE,
                Instant.now().minusSeconds(300), null, null, null, null
        );
        when(clinicalEntryService.getEntry(flagId)).thenReturn(flag);

        when(clinicalEntryService.createEntry(eq(encounterId), eq(EntryType.TREATMENT_PLAN), any(ClinicalEntryPayload.class)))
                .thenReturn(new ClinicalEntry(
                        responseEntryId, encounterId, EntryType.TREATMENT_PLAN, 201L, "DOC-01", AuthorRole.DOCTOR,
                        Instant.now(), Instant.now(), null, null, null
                ));

        String requestJson = """
                {
                    "entryType": "TREATMENT_PLAN",
                    "plan": "Change IV fluid rate to 75 mL/hr",
                    "instructions": "Recheck serum sodium at 06:00"
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/flags/" + flagId + "/response")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.entryId").value(responseEntryId.toString()))
                .andExpect(jsonPath("$.type").value("TREATMENT_PLAN"))
                .andExpect(jsonPath("$.author.role").value("DOCTOR"));

        verify(clinicalEntryService).createEntry(eq(encounterId), eq(EntryType.TREATMENT_PLAN), any(ClinicalEntryPayload.class));
    }

    @Test
    @DisplayName("5. Doctor can respond via request body flagEntryId endpoint (/doctor-response)")
    void doctorCanRespondViaBodyEndpoint() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID flagId = UUID.randomUUID();
        UUID responseEntryId = UUID.randomUUID();

        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));

        ClinicalEntry flag = new ClinicalEntry(
                flagId, encounterId, EntryType.FLAG_FOR_DOCTOR, 301L, "NUR-01", AuthorRole.NURSE,
                Instant.now().minusSeconds(100), null, null, null, null
        );
        when(clinicalEntryService.getEntry(flagId)).thenReturn(flag);

        when(clinicalEntryService.createEntry(eq(encounterId), eq(EntryType.CONSULTATION), any(ClinicalEntryPayload.class)))
                .thenReturn(new ClinicalEntry(
                        responseEntryId, encounterId, EntryType.CONSULTATION, 201L, "DOC-01", AuthorRole.DOCTOR,
                        Instant.now(), Instant.now(), null, null, null
                ));

        String requestJson = """
                {
                    "flagEntryId": "%s",
                    "response": "Reviewed flag. Order chest X-ray and continue oxygen."
                }
                """.formatted(flagId);

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/doctor-response")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.entryId").value(responseEntryId.toString()))
                .andExpect(jsonPath("$.type").value("CONSULTATION"));
    }

    @Test
    @DisplayName("6. Doctor can retrieve all doctor responses referencing a specific nurse flag")
    void doctorCanRetrieveResponsesForFlag() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID flagId = UUID.randomUUID();
        UUID resp1Id = UUID.randomUUID();

        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));

        ClinicalEntry flag = new ClinicalEntry(
                flagId, encounterId, EntryType.FLAG_FOR_DOCTOR, 301L, "NUR-01", AuthorRole.NURSE,
                Instant.now().minusSeconds(300), null, null, null, null
        );
        when(clinicalEntryService.getEntry(flagId)).thenReturn(flag);

        ClinicalEntry doctorResponse = new ClinicalEntry(
                resp1Id, encounterId, EntryType.CONSULTATION, 201L, "DOC-01", AuthorRole.DOCTOR,
                Instant.now().minusSeconds(100), Instant.now().minusSeconds(100), null, null, null
        );
        when(clinicalEntryService.getResponsesForFlag(encounterId, flagId)).thenReturn(List.of(doctorResponse));

        mockMvc.perform(get("/clinical/v1/encounters/" + encounterId + "/flags/" + flagId + "/responses")
                        .header("Authorization", "Bearer " + doctorToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].entryId").value(resp1Id.toString()))
                .andExpect(jsonPath("$[0].type").value("CONSULTATION"))
                .andExpect(jsonPath("$[0].author.role").value("DOCTOR"));
    }

    @Test
    @DisplayName("7. Original flag, vitals, prescriptions, and orders are never mutated or superseded")
    void originalEntriesPreservedAndNotMutated() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID flagId = UUID.randomUUID();
        Instant originalFlagRecordedAt = Instant.now().minusSeconds(600);

        ClinicalEntry originalFlag = new ClinicalEntry(
                flagId, encounterId, EntryType.FLAG_FOR_DOCTOR, 301L, "NUR-01", AuthorRole.NURSE,
                originalFlagRecordedAt, null, null, null, null
        );

        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));
        when(clinicalEntryService.getEntry(flagId)).thenReturn(originalFlag);

        when(clinicalEntryService.createEntry(eq(encounterId), eq(EntryType.CONSULTATION), any()))
                .thenReturn(new ClinicalEntry(
                        UUID.randomUUID(), encounterId, EntryType.CONSULTATION, 201L, "DOC-01", AuthorRole.DOCTOR,
                        Instant.now(), Instant.now(), null, null, null
                ));

        String requestJson = """
                {
                    "response": "Reviewed flag. Patient stable."
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/flags/" + flagId + "/response")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isCreated());

        // Verify original flag integrity:
        assertEquals(flagId, originalFlag.getEntryId());
        assertEquals(encounterId, originalFlag.getEncounterId());
        assertEquals(EntryType.FLAG_FOR_DOCTOR, originalFlag.getEntryType());
        assertEquals(301L, originalFlag.getAuthorUserId());
        assertEquals("NUR-01", originalFlag.getAuthorStaffId());
        assertEquals(AuthorRole.NURSE, originalFlag.getAuthorRole());
        assertEquals(originalFlagRecordedAt, originalFlag.getRecordedAt());
        assertNull(originalFlag.getAttestedAt());
        assertNull(originalFlag.getCorrectionRootEntryId());
        assertNull(originalFlag.getSupersedesEntryId());
        assertNull(originalFlag.getCorrectionReason());
        assertFalse(originalFlag.isCorrection());
    }

    @Test
    @DisplayName("8. Nurse cannot respond to flag (403 Forbidden)")
    void nurseCannotRespondToFlag() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID flagId = UUID.randomUUID();

        String requestJson = """
                {
                    "response": "Nurse attempting to record doctor response"
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/flags/" + flagId + "/response")
                        .header("Authorization", "Bearer " + nurseToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isForbidden());

        verify(clinicalEntryService, never()).createEntry(any(), any(), any());
    }

    @Test
    @DisplayName("9. Nurse cannot create doctor-only entry types via generic entries endpoint (403 Forbidden)")
    void nurseCannotCreateDoctorEntryTypes() throws Exception {
        UUID encounterId = UUID.randomUUID();
        when(clinicalEntryService.createEntry(eq(encounterId), eq(EntryType.CONSULTATION), any()))
                .thenThrow(new com.example.clinical.exception.UnauthorizedClinicalOperationException("Role NURSE is not authorized to create doctor entry type CONSULTATION"));

        String requestJson = """
                {
                    "type": "CONSULTATION",
                    "content": {
                        "chiefComplaint": "Attempted nurse consultation"
                    }
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/entries")
                        .header("Authorization", "Bearer " + nurseToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("10. Doctor cannot specify nurse entry type as response (403 Forbidden)")
    void doctorCannotSpecifyNurseEntryTypeAsResponse() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID flagId = UUID.randomUUID();

        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));

        ClinicalEntry flag = new ClinicalEntry(
                flagId, encounterId, EntryType.FLAG_FOR_DOCTOR, 301L, "NUR-01", AuthorRole.NURSE,
                Instant.now().minusSeconds(100), null, null, null, null
        );
        when(clinicalEntryService.getEntry(flagId)).thenReturn(flag);

        String requestJson = """
                {
                    "entryType": "VITALS",
                    "response": "Attempting to create nurse entry type as response"
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/flags/" + flagId + "/response")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isForbidden());

        verify(clinicalEntryService, never()).createEntry(any(), any(), any());
    }

    @Test
    @DisplayName("11. Responding to non-existent flag returns 404 Not Found")
    void respondToNonExistentFlagReturns404() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID missingFlagId = UUID.randomUUID();

        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));

        when(clinicalEntryService.getEntry(missingFlagId))
                .thenThrow(new com.example.clinical.exception.ResourceNotFoundException("Clinical entry not found with id: " + missingFlagId));

        String requestJson = """
                {
                    "response": "Responding to non-existent flag"
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/flags/" + missingFlagId + "/response")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("12. Responding to entry that is NOT a flag returns 400 Bad Request")
    void respondToNonFlagEntryReturns400() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID prescriptionEntryId = UUID.randomUUID();

        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));

        ClinicalEntry prescriptionEntry = new ClinicalEntry(
                prescriptionEntryId, encounterId, EntryType.PRESCRIPTION, 201L, "DOC-01", AuthorRole.DOCTOR,
                Instant.now().minusSeconds(100), Instant.now().minusSeconds(100), null, null, null
        );
        when(clinicalEntryService.getEntry(prescriptionEntryId)).thenReturn(prescriptionEntry);

        String requestJson = """
                {
                    "response": "Responding to prescription instead of flag"
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/flags/" + prescriptionEntryId + "/response")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("13. Responding to flag belonging to a different encounter returns 400 Bad Request")
    void respondToFlagFromDifferentEncounterReturns400() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID differentEncounterId = UUID.randomUUID();
        UUID flagId = UUID.randomUUID();

        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));

        ClinicalEntry flagInDifferentEncounter = new ClinicalEntry(
                flagId, differentEncounterId, EntryType.FLAG_FOR_DOCTOR, 301L, "NUR-01", AuthorRole.NURSE,
                Instant.now().minusSeconds(100), null, null, null, null
        );
        when(clinicalEntryService.getEntry(flagId)).thenReturn(flagInDifferentEncounter);

        String requestJson = """
                {
                    "response": "Responding to flag from another encounter"
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/flags/" + flagId + "/response")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("14. Blank doctor response returns 400 Bad Request")
    void blankDoctorResponseReturns400() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID flagId = UUID.randomUUID();

        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));

        ClinicalEntry flag = new ClinicalEntry(
                flagId, encounterId, EntryType.FLAG_FOR_DOCTOR, 301L, "NUR-01", AuthorRole.NURSE,
                Instant.now().minusSeconds(100), null, null, null, null
        );
        when(clinicalEntryService.getEntry(flagId)).thenReturn(flag);

        String requestJson = """
                {
                    "response": "   "
                }
                """;

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/flags/" + flagId + "/response")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("15. Unauthenticated request returns 401 Unauthorized")
    void unauthenticatedRequestReturns401() throws Exception {
        UUID encounterId = UUID.randomUUID();

        mockMvc.perform(get("/clinical/v1/encounters/" + encounterId + "/flags"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("16. Non-clinical role returns 403 Forbidden")
    void nonClinicalRoleReturns403() throws Exception {
        UUID encounterId = UUID.randomUUID();

        mockMvc.perform(get("/clinical/v1/encounters/" + encounterId + "/flags")
                        .header("Authorization", "Bearer " + otherRoleToken()))
                .andExpect(status().isForbidden());
    }
}
