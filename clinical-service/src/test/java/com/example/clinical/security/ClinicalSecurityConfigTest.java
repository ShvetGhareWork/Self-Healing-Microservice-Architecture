package com.example.clinical.security;

import com.example.clinical.ClinicalServiceApplication;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.List;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest(
        classes = ClinicalServiceApplication.class,
        properties = {
                "jwt.secret-key=clinical-context-test-secret-with-more-than-32-bytes-and-64-bit-padding",
                "eureka.client.enabled=false",
                "spring.autoconfigure.exclude=org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration,org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration,org.springframework.boot.autoconfigure.flyway.FlywayAutoConfiguration"
        }
)
@AutoConfigureMockMvc
class ClinicalSecurityConfigTest {

    private static final String TEST_SECRET = "clinical-context-test-secret-with-more-than-32-bytes-and-64-bit-padding";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private IdentityJwtVerifier jwtVerifier;

    @org.springframework.test.context.bean.override.mockito.MockitoBean
    private com.example.clinical.service.EncounterService encounterService;

    @org.springframework.test.context.bean.override.mockito.MockitoBean
    private com.example.clinical.service.ClinicalEntryService clinicalEntryService;

    @Value("${server.port}")
    private int configuredPort;

    @Test
    void applicationUsesClinicalPort() {
        assertEquals(8088, configuredPort);
    }

    @Test
    void applicationContextStartsAndHealthIsPublicWithoutDetails() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.components").doesNotExist());
    }

    @Test
    void missingBearerTokenIsRejectedForProtectedPath() throws Exception {
        mockMvc.perform(get("/clinical/foundation-protected"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void malformedBearerTokenIsRejected() throws Exception {
        mockMvc.perform(get("/clinical/foundation-protected")
                        .header("Authorization", "Bearer malformed"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void configuredKeyAuthenticatesPrincipalWithoutApplyingRolePolicyYet() throws Exception {
        assertEquals("42", jwtVerifier.verify(tokenWithStaffId("PATIENT", "")).userId());
        mockMvc.perform(get("/clinical/foundation-protected")
                .header("Authorization", "Bearer " + tokenWithStaffId("PATIENT", "")))
                .andExpect(status().isNotFound());
    }

    @Test
    void tokenSignedWithAnotherKeyIsRejected() throws Exception {
        mockMvc.perform(get("/clinical/foundation-protected")
                        .header("Authorization", "Bearer " + token("DOCTOR", "wrong-test-secret-with-more-than-32-bytes")))
                .andExpect(status().isUnauthorized());
    }

    private static String token(String role, String secret) {
        return tokenWithSecret(role, "STAFF-TEST-0042", secret);
    }

    private static String tokenWithStaffId(String role, String staffId) {
        return tokenWithSecret(role, staffId, TEST_SECRET);
    }

    private static String tokenWithSecret(String role, String staffId, String secret) {
        return Jwts.builder()
                .subject("clinical-test@example.test")
                .claim("userId", "42")
                .claim("staffId", staffId)
                .claim("roles", List.of(role))
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8)))
                .compact();
    }
}