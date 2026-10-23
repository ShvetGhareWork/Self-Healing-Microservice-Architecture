package com.example.clinical.controller;

import com.example.clinical.ClinicalServiceApplication;
import com.example.clinical.domain.entity.ClinicalEncounter;
import com.example.clinical.exception.PatientNotFoundException;
import com.example.clinical.exception.ResourceNotFoundException;
import com.example.clinical.exception.UpstreamServiceException;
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

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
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
class EncounterControllerTest {

    private static final String TEST_SECRET = "clinical-context-test-secret-with-more-than-32-bytes-and-64-bit-padding";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private EncounterService encounterService;

    @MockitoBean
    private com.example.clinical.service.ClinicalEntryService clinicalEntryService;

    private String createToken(String role, String userId, String staffId, long ttlMillis) {
        return Jwts.builder()
                .subject(userId + "@example.test")
                .claim("userId", userId)
                .claim("staffId", staffId)
                .claim("roles", List.of(role))
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + ttlMillis))
                .signWith(Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8)))
                .compact();
    }

    private String doctorToken() {
        return createToken("DOCTOR", "201", "DOC-01", 60000);
    }

    private String nurseToken() {
        return createToken("NURSE", "301", "NUR-01", 60000);
    }

    private String adminToken() {
        return createToken("ADMIN", "101", "ADM-01", 60000);
    }

    private String patientToken() {
        return createToken("PATIENT", "501", "", 60000);
    }

    @Test
    @DisplayName("Missing bearer token returns 401")
    void missingTokenReturns401() throws Exception {
        mockMvc.perform(post("/clinical/v1/patients/1001/encounters")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Malformed bearer token returns 401")
    void malformedTokenReturns401() throws Exception {
        mockMvc.perform(post("/clinical/v1/patients/1001/encounters")
                        .header("Authorization", "Bearer invalid-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Expired token returns 401")
    void expiredTokenReturns401() throws Exception {
        String expired = createToken("DOCTOR", "201", "DOC-01", -1000);
        mockMvc.perform(post("/clinical/v1/patients/1001/encounters")
                        .header("Authorization", "Bearer " + expired)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Admin role is rejected with 403 Forbidden")
    void adminRoleRejectedWith403() throws Exception {
        mockMvc.perform(post("/clinical/v1/patients/1001/encounters")
                        .header("Authorization", "Bearer " + adminToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("Patient role is rejected with 403 Forbidden")
    void patientRoleRejectedWith403() throws Exception {
        mockMvc.perform(get("/clinical/v1/patients/1001/encounters")
                        .header("Authorization", "Bearer " + patientToken()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("Valid encounter creation succeeds with 201 and Location header")
    void createEncounterSuccess() throws Exception {
        UUID encounterId = UUID.randomUUID();
        ClinicalEncounter created = new ClinicalEncounter(
                encounterId, 1001L, "{\"system\":\"appointment\",\"id\":\"apt-1\"}", 201L, "DOC-01", Instant.now()
        );
        when(encounterService.createEncounter(eq(1001L), any())).thenReturn(created);

        mockMvc.perform(post("/clinical/v1/patients/1001/encounters")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"externalReferences\":[{\"system\":\"appointment\",\"id\":\"apt-1\"}]}"))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "/clinical/v1/encounters/" + encounterId))
                .andExpect(jsonPath("$.encounterId").value(encounterId.toString()))
                .andExpect(jsonPath("$.patientId").value(1001))
                .andExpect(jsonPath("$.createdBy.userId").value(201))
                .andExpect(jsonPath("$.createdBy.staffId").value("DOC-01"));
    }

    @Test
    @DisplayName("Nurse is also authorized to create encounter")
    void nurseCreateEncounterSuccess() throws Exception {
        UUID encounterId = UUID.randomUUID();
        ClinicalEncounter created = new ClinicalEncounter(
                encounterId, 1001L, null, 301L, "NUR-01", Instant.now()
        );
        when(encounterService.createEncounter(eq(1001L), any())).thenReturn(created);

        mockMvc.perform(post("/clinical/v1/patients/1001/encounters")
                        .header("Authorization", "Bearer " + nurseToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.encounterId").value(encounterId.toString()));
    }

    @Test
    @DisplayName("Unknown patient returns 404")
    void unknownPatientReturns404() throws Exception {
        when(encounterService.createEncounter(eq(9999L), any()))
                .thenThrow(new PatientNotFoundException(9999L));

        mockMvc.perform(post("/clinical/v1/patients/9999/encounters")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"))
                .andExpect(jsonPath("$.message").value("Patient not found with id: 9999"));
    }

    @Test
    @DisplayName("Patient service unavailable returns 503")
    void patientServiceUnavailableReturns503() throws Exception {
        when(encounterService.createEncounter(eq(1001L), any()))
                .thenThrow(new UpstreamServiceException("Patient service unreachable"));

        mockMvc.perform(post("/clinical/v1/patients/1001/encounters")
                        .header("Authorization", "Bearer " + doctorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("SERVICE_UNAVAILABLE"));
    }

    @Test
    @DisplayName("Get encounter succeeds for existing ID")
    void getEncounterSuccess() throws Exception {
        UUID encounterId = UUID.randomUUID();
        ClinicalEncounter encounter = new ClinicalEncounter(
                encounterId, 1001L, null, 201L, "DOC-01", Instant.now()
        );
        when(encounterService.getEncounter(encounterId)).thenReturn(encounter);

        mockMvc.perform(get("/clinical/v1/encounters/" + encounterId)
                        .header("Authorization", "Bearer " + doctorToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.encounterId").value(encounterId.toString()))
                .andExpect(jsonPath("$.patientId").value(1001));
    }

    @Test
    @DisplayName("Get unknown encounter returns 404")
    void getUnknownEncounterReturns404() throws Exception {
        UUID unknownId = UUID.randomUUID();
        when(encounterService.getEncounter(unknownId))
                .thenThrow(new ResourceNotFoundException("Encounter not found with id: " + unknownId));

        mockMvc.perform(get("/clinical/v1/encounters/" + unknownId)
                        .header("Authorization", "Bearer " + doctorToken()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    @DisplayName("List encounters returns paginated deterministic results")
    void listEncountersPaginationSuccess() throws Exception {
        UUID enc1 = UUID.randomUUID();
        UUID enc2 = UUID.randomUUID();
        List<ClinicalEncounter> list = List.of(
                new ClinicalEncounter(enc1, 1001L, null, 201L, "DOC-01", Instant.now()),
                new ClinicalEncounter(enc2, 1001L, null, 201L, "DOC-01", Instant.now().minusSeconds(100))
        );
        when(encounterService.listEncountersForPatient(eq(1001L), any()))
                .thenReturn(new PageImpl<>(list, PageRequest.of(0, 20), 2));

        mockMvc.perform(get("/clinical/v1/patients/1001/encounters?page=0&size=20")
                        .header("Authorization", "Bearer " + doctorToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(20));
    }

    @Test
    @DisplayName("Invalid pagination size returns 400")
    void invalidPaginationReturns400() throws Exception {
        mockMvc.perform(get("/clinical/v1/patients/1001/encounters?page=0&size=0")
                        .header("Authorization", "Bearer " + doctorToken()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("Unsupported HTTP methods (e.g. PUT) return 405 METHOD_NOT_ALLOWED")
    void unsupportedHttpMethodsReturn405() throws Exception {
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/clinical/v1/encounters/" + UUID.randomUUID())
                        .header("Authorization", "Bearer " + doctorToken()))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.code").value("METHOD_NOT_ALLOWED"));
    }
}

