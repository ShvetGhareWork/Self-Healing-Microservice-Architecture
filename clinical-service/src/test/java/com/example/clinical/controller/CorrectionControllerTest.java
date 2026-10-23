package com.example.clinical.controller;

import com.example.clinical.ClinicalServiceApplication;
import com.example.clinical.domain.entity.ClinicalEncounter;
import com.example.clinical.domain.entity.ClinicalEntry;
import com.example.clinical.domain.entity.ClinicalEntryContent;
import com.example.clinical.domain.enums.AuthorRole;
import com.example.clinical.domain.enums.EntryType;
import com.example.clinical.exception.LineageConflictException;
import com.example.clinical.exception.ResourceNotFoundException;
import com.example.clinical.exception.UnauthorizedClinicalOperationException;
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
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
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
class CorrectionControllerTest {

    private static final String TEST_SECRET = "clinical-context-test-secret-with-more-than-32-bytes-and-64-bit-padding";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ClinicalEntryService clinicalEntryService;

    @MockitoBean
    private EncounterService encounterService;

    private String createToken(String role, String userId, String staffId) {
        return Jwts.builder()
                .subject(userId + "@example.test")
                .claim("userId", userId)
                .claim("staffId", staffId)
                .claim("roles", List.of(role))
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60000))
                .signWith(Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8)))
                .compact();
    }

    private String doctorToken(String userId, String staffId) {
        return createToken("DOCTOR", userId, staffId);
    }

    @Test
    @DisplayName("Same author appending valid correction succeeds with 201 Created and lineage links")
    void sameAuthorCorrectionSuccess() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID rootEntryId = UUID.randomUUID();
        UUID correctionId = UUID.randomUUID();

        ClinicalEntry rootEntry = new ClinicalEntry(
                rootEntryId, encounterId, EntryType.DIAGNOSIS, 201L, "DOC-01", AuthorRole.DOCTOR,
                Instant.now().minusSeconds(60), Instant.now().minusSeconds(60), null, null, null
        );

        ClinicalEntry correction = new ClinicalEntry(
                correctionId, encounterId, EntryType.DIAGNOSIS, 201L, "DOC-01", AuthorRole.DOCTOR,
                Instant.now(), Instant.now(), rootEntryId, rootEntryId, "Corrected typographical error"
        );

        when(clinicalEntryService.getEntry(rootEntryId)).thenReturn(rootEntry);
        when(clinicalEntryService.appendCorrection(eq(rootEntryId), eq(rootEntryId), eq("Corrected typographical error"), any()))
                .thenReturn(correction);
        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));
        when(clinicalEntryService.getGenericContent(correctionId))
                .thenReturn(Optional.of(new ClinicalEntryContent(correctionId, "{\"diagnosis\":\"Acute bronchitis\"}")));

        mockMvc.perform(post("/clinical/v1/entries/" + rootEntryId + "/corrections")
                        .header("Authorization", "Bearer " + doctorToken("201", "DOC-01"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expectedHeadEntryId\":\"" + rootEntryId + "\",\"correctionReason\":\"Corrected typographical error\",\"content\":{\"diagnosis\":\"Acute bronchitis\"}}"))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "/clinical/v1/entries/" + correctionId))
                .andExpect(jsonPath("$.entryId").value(correctionId.toString()))
                .andExpect(jsonPath("$.correctionRootEntryId").value(rootEntryId.toString()))
                .andExpect(jsonPath("$.supersedesEntryId").value(rootEntryId.toString()))
                .andExpect(jsonPath("$.correctionReason").value("Corrected typographical error"));
    }

    @Test
    @DisplayName("Different author attempting correction is rejected with 403 Forbidden")
    void differentAuthorRejectedWith403() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID rootEntryId = UUID.randomUUID();

        ClinicalEntry rootEntry = new ClinicalEntry(
                rootEntryId, encounterId, EntryType.DIAGNOSIS, 201L, "DOC-01", AuthorRole.DOCTOR,
                Instant.now().minusSeconds(60), Instant.now().minusSeconds(60), null, null, null
        );

        when(clinicalEntryService.getEntry(rootEntryId)).thenReturn(rootEntry);
        when(clinicalEntryService.appendCorrection(eq(rootEntryId), eq(rootEntryId), eq("Other doctor correction"), any()))
                .thenThrow(new UnauthorizedClinicalOperationException("Only original author is permitted to correct this record"));

        mockMvc.perform(post("/clinical/v1/entries/" + rootEntryId + "/corrections")
                        .header("Authorization", "Bearer " + doctorToken("202", "DOC-02"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expectedHeadEntryId\":\"" + rootEntryId + "\",\"correctionReason\":\"Other doctor correction\",\"content\":{\"diagnosis\":\"Pneumonia\"}}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("Stale expected head entry ID is rejected with 409 Conflict")
    void staleHeadRejectedWith409() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID rootEntryId = UUID.randomUUID();
        UUID staleHeadId = UUID.randomUUID();

        ClinicalEntry rootEntry = new ClinicalEntry(
                rootEntryId, encounterId, EntryType.DIAGNOSIS, 201L, "DOC-01", AuthorRole.DOCTOR,
                Instant.now().minusSeconds(60), Instant.now().minusSeconds(60), null, null, null
        );

        when(clinicalEntryService.getEntry(rootEntryId)).thenReturn(rootEntry);
        when(clinicalEntryService.appendCorrection(eq(rootEntryId), eq(staleHeadId), any(), any()))
                .thenThrow(new LineageConflictException("Expected head entry is stale; it has already been superseded"));

        mockMvc.perform(post("/clinical/v1/entries/" + rootEntryId + "/corrections")
                        .header("Authorization", "Bearer " + doctorToken("201", "DOC-01"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expectedHeadEntryId\":\"" + staleHeadId + "\",\"correctionReason\":\"Conflict test\",\"content\":{\"diagnosis\":\"Pneumonia\"}}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"));
    }

    @Test
    @DisplayName("Blank correction reason is rejected with 400 Bad Request")
    void blankReasonRejectedWith400() throws Exception {
        UUID rootEntryId = UUID.randomUUID();

        mockMvc.perform(post("/clinical/v1/entries/" + rootEntryId + "/corrections")
                        .header("Authorization", "Bearer " + doctorToken("201", "DOC-01"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expectedHeadEntryId\":\"" + rootEntryId + "\",\"correctionReason\":\"   \",\"content\":{\"diagnosis\":\"Pneumonia\"}}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("Unknown root entry returns 404 Not Found")
    void unknownRootReturns404() throws Exception {
        UUID unknownRootId = UUID.randomUUID();
        when(clinicalEntryService.getEntry(unknownRootId))
                .thenThrow(new ResourceNotFoundException("Root entry not found with id: " + unknownRootId));

        mockMvc.perform(post("/clinical/v1/entries/" + unknownRootId + "/corrections")
                        .header("Authorization", "Bearer " + doctorToken("201", "DOC-01"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expectedHeadEntryId\":\"" + unknownRootId + "\",\"correctionReason\":\"Correction\",\"content\":{\"diagnosis\":\"Pneumonia\"}}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }
}
