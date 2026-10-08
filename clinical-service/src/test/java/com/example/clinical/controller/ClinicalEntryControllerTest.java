package com.example.clinical.controller;

import com.example.clinical.ClinicalServiceApplication;
import com.example.clinical.domain.entity.ClinicalEncounter;
import com.example.clinical.domain.entity.ClinicalEntry;
import com.example.clinical.domain.entity.ClinicalEntryContent;
import com.example.clinical.domain.entity.ClinicalOrder;
import com.example.clinical.domain.entity.MedicationAdministration;
import com.example.clinical.domain.entity.PrescriptionItem;
import com.example.clinical.domain.entity.VitalMeasurement;
import com.example.clinical.domain.enums.AuthorRole;
import com.example.clinical.domain.enums.EntryType;
import com.example.clinical.domain.enums.OrderKind;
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
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
class ClinicalEntryControllerTest {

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

    private String doctorToken() {
        return createToken("DOCTOR", "201", "DOC-01");
    }

    private String nurseToken() {
        return createToken("NURSE", "301", "NUR-01");
    }

    private String labTechToken() {
        return createToken("LAB_TECHNICIAN", "401", "LAB-01");
    }

    @Test
    @DisplayName("Lab technician role is rejected with 403 Forbidden")
    void labTechnicianRejectedWith403() throws Exception {
        UUID encounterId = UUID.randomUUID();
        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/entries")
                        .header("Authorization", "Bearer " + labTechToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"SOAP_NOTE\",\"content\":{\"subjective\":\"test\"}}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("Doctor creating generic doctor entry succeeds with 201 Created")
    void doctorCreateGenericEntrySuccess() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID entryId = UUID.randomUUID();
        ClinicalEntry created = new ClinicalEntry(
                entryId, encounterId, EntryType.SOAP_NOTE, 201L, "DOC-01", AuthorRole.DOCTOR,
                Instant.now(), Instant.now(), null, null, null
        );

        when(clinicalEntryService.createEntry(eq(encounterId), eq(EntryType.SOAP_NOTE), any()))
                .thenReturn(created);
        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));
        when(clinicalEntryService.getGenericContent(entryId))
                .thenReturn(Optional.of(new ClinicalEntryContent(entryId, "{\"subjective\":\"Fever\",\"plan\":\"Rest\"}")));

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/entries")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"SOAP_NOTE\",\"content\":{\"subjective\":\"Fever\",\"plan\":\"Rest\"}}"))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "/clinical/v1/entries/" + entryId))
                .andExpect(jsonPath("$.entryId").value(entryId.toString()))
                .andExpect(jsonPath("$.type").value("SOAP_NOTE"))
                .andExpect(jsonPath("$.patientId").value(1001))
                .andExpect(jsonPath("$.author.role").value("DOCTOR"))
                .andExpect(jsonPath("$.attestedAt").isNotEmpty());
    }

    @Test
    @DisplayName("Nurse creating nurse entry (VITALS) succeeds with 201 Created and null attestedAt")
    void nurseCreateVitalsSuccess() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID entryId = UUID.randomUUID();
        ClinicalEntry created = new ClinicalEntry(
                entryId, encounterId, EntryType.VITALS, 301L, "NUR-01", AuthorRole.NURSE,
                Instant.now(), null, null, null, null
        );

        when(clinicalEntryService.createEntry(eq(encounterId), eq(EntryType.VITALS), any()))
                .thenReturn(created);
        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));
        when(clinicalEntryService.getVitalMeasurements(entryId))
                .thenReturn(List.of(new VitalMeasurement(UUID.randomUUID(), entryId, "HEART_RATE", new BigDecimal("72"), "bpm", Instant.now())));

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/entries")
                        .header("Authorization", "Bearer " + nurseToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"VITALS\",\"content\":{\"measurements\":[{\"measurementType\":\"HEART_RATE\",\"numericValue\":72,\"unit\":\"bpm\"}]}}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.entryId").value(entryId.toString()))
                .andExpect(jsonPath("$.type").value("VITALS"))
                .andExpect(jsonPath("$.author.role").value("NURSE"))
                .andExpect(jsonPath("$.attestedAt").doesNotExist())
                .andExpect(jsonPath("$.content.measurements[0].measurementType").value("HEART_RATE"));
    }

    @Test
    @DisplayName("Nurse attempting doctor entry type (PRESCRIPTION) is rejected with 403")
    void nurseAttemptingDoctorTypeRejectedWith403() throws Exception {
        UUID encounterId = UUID.randomUUID();
        when(clinicalEntryService.createEntry(eq(encounterId), eq(EntryType.PRESCRIPTION), any()))
                .thenThrow(new UnauthorizedClinicalOperationException("Role NURSE is not authorized to create doctor entry type PRESCRIPTION"));

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/entries")
                        .header("Authorization", "Bearer " + nurseToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"PRESCRIPTION\",\"content\":{\"items\":[{\"medicationDisplay\":\"Aspirin\",\"doseValue\":100,\"doseUnit\":\"mg\",\"route\":\"oral\"}]}}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("Doctor attempting nurse entry type (VITALS) is rejected with 403")
    void doctorAttemptingNurseTypeRejectedWith403() throws Exception {
        UUID encounterId = UUID.randomUUID();
        when(clinicalEntryService.createEntry(eq(encounterId), eq(EntryType.VITALS), any()))
                .thenThrow(new UnauthorizedClinicalOperationException("Role DOCTOR is not authorized to create nurse entry type VITALS"));

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/entries")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"VITALS\",\"content\":{\"measurements\":[{\"measurementType\":\"BP\",\"numericValue\":120,\"unit\":\"mmHg\"}]}}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("Creating order (LAB_ORDER) succeeds with structured response")
    void createOrderSuccess() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID entryId = UUID.randomUUID();
        ClinicalEntry created = new ClinicalEntry(
                entryId, encounterId, EntryType.LAB_ORDER, 201L, "DOC-01", AuthorRole.DOCTOR,
                Instant.now(), Instant.now(), null, null, null
        );

        when(clinicalEntryService.createEntry(eq(encounterId), eq(EntryType.LAB_ORDER), any()))
                .thenReturn(created);
        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));
        when(clinicalEntryService.getClinicalOrder(entryId))
                .thenReturn(Optional.of(new ClinicalOrder(entryId, OrderKind.LAB, "Complete Blood Count", "LAB-001", "ROUTINE", "Fever check", null)));

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/entries")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LAB_ORDER\",\"content\":{\"requestedItem\":\"Complete Blood Count\",\"catalogCode\":\"LAB-001\",\"priority\":\"ROUTINE\",\"indication\":\"Fever check\"}}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.content.requestedItem").value("Complete Blood Count"))
                .andExpect(jsonPath("$.content.orderKind").value("LAB"));
    }

    @Test
    @DisplayName("Creating medication administration succeeds with structured response")
    void createMedicationAdministrationSuccess() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID entryId = UUID.randomUUID();
        ClinicalEntry created = new ClinicalEntry(
                entryId, encounterId, EntryType.MEDICATION_ADMINISTRATION, 301L, "NUR-01", AuthorRole.NURSE,
                Instant.now(), null, null, null, null
        );

        when(clinicalEntryService.createEntry(eq(encounterId), eq(EntryType.MEDICATION_ADMINISTRATION), any()))
                .thenReturn(created);
        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));
        when(clinicalEntryService.getMedicationAdministration(entryId))
                .thenReturn(Optional.of(new MedicationAdministration(entryId, null, "Paracetamol 500mg", new BigDecimal("500"), "mg", "oral", Instant.now())));

        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/entries")
                        .header("Authorization", "Bearer " + nurseToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"MEDICATION_ADMINISTRATION\",\"content\":{\"medicationDisplay\":\"Paracetamol 500mg\",\"doseValue\":500,\"doseUnit\":\"mg\",\"route\":\"oral\"}}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.content.medicationDisplay").value("Paracetamol 500mg"))
                .andExpect(jsonPath("$.author.role").value("NURSE"));
    }

    @Test
    @DisplayName("Invalid payload structure returns 400 Bad Request")
    void invalidPayloadReturns400() throws Exception {
        UUID encounterId = UUID.randomUUID();
        mockMvc.perform(post("/clinical/v1/encounters/" + encounterId + "/entries")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"PRESCRIPTION\",\"content\":{\"items\":[]}}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_OPERATION"));
    }

    @Test
    @DisplayName("Get entry by ID returns 200 OK")
    void getEntryByIdSuccess() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID entryId = UUID.randomUUID();
        ClinicalEntry entry = new ClinicalEntry(
                entryId, encounterId, EntryType.CONSULTATION, 201L, "DOC-01", AuthorRole.DOCTOR,
                Instant.now(), Instant.now(), null, null, null
        );

        when(clinicalEntryService.getEntry(entryId)).thenReturn(entry);
        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));
        when(clinicalEntryService.getGenericContent(entryId))
                .thenReturn(Optional.of(new ClinicalEntryContent(entryId, "{\"notes\":\"Routine checkup\"}")));

        mockMvc.perform(get("/clinical/v1/entries/" + entryId)
                        .header("Authorization", "Bearer " + doctorToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.entryId").value(entryId.toString()))
                .andExpect(jsonPath("$.patientId").value(1001))
                .andExpect(jsonPath("$.type").value("CONSULTATION"));
    }

    @Test
    @DisplayName("Get unknown entry returns 404")
    void getUnknownEntryReturns404() throws Exception {
        UUID unknownId = UUID.randomUUID();
        when(clinicalEntryService.getEntry(unknownId))
                .thenThrow(new ResourceNotFoundException("Clinical entry not found with id: " + unknownId));

        mockMvc.perform(get("/clinical/v1/entries/" + unknownId)
                        .header("Authorization", "Bearer " + doctorToken()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    @DisplayName("Timeline returns complete history and preserves original/superseded entries")
    void getTimelinePreservesAllEntries() throws Exception {
        UUID encounterId = UUID.randomUUID();
        UUID originalId = UUID.randomUUID();
        UUID correctionId = UUID.randomUUID();

        ClinicalEntry original = new ClinicalEntry(
                originalId, encounterId, EntryType.DIAGNOSIS, 201L, "DOC-01", AuthorRole.DOCTOR,
                Instant.now().minusSeconds(300), Instant.now().minusSeconds(300), null, null, null
        );
        ClinicalEntry correction = new ClinicalEntry(
                correctionId, encounterId, EntryType.DIAGNOSIS, 201L, "DOC-01", AuthorRole.DOCTOR,
                Instant.now(), Instant.now(), originalId, originalId, "Refined diagnosis"
        );

        when(encounterService.getEncounter(encounterId))
                .thenReturn(new ClinicalEncounter(encounterId, 1001L, null, 201L, "DOC-01", Instant.now()));
        when(clinicalEntryService.getTimelineForEncounter(eq(encounterId), any()))
                .thenReturn(new PageImpl<>(List.of(original, correction), PageRequest.of(0, 50), 2));
        when(clinicalEntryService.getGenericContent(originalId))
                .thenReturn(Optional.of(new ClinicalEntryContent(originalId, "{\"text\":\"Initial diagnosis\"}")));
        when(clinicalEntryService.getGenericContent(correctionId))
                .thenReturn(Optional.of(new ClinicalEntryContent(correctionId, "{\"text\":\"Corrected diagnosis\"}")));

        mockMvc.perform(get("/clinical/v1/encounters/" + encounterId + "/entries?page=0&size=50")
                        .header("Authorization", "Bearer " + doctorToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[0].entryId").value(originalId.toString()))
                .andExpect(jsonPath("$.items[0].supersedesEntryId").doesNotExist())
                .andExpect(jsonPath("$.items[1].entryId").value(correctionId.toString()))
                .andExpect(jsonPath("$.items[1].supersedesEntryId").value(originalId.toString()))
                .andExpect(jsonPath("$.items[1].correctionReason").value("Refined diagnosis"));
    }
}
