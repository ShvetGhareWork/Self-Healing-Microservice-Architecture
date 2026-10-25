package com.example.clinical.security;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class IdentityJwtVerifierTest {

    private static final String TEST_SECRET = "clinical-unit-test-secret-with-more-than-32-bytes";

    private final IdentityJwtVerifier verifier = new IdentityJwtVerifier(TEST_SECRET);

    @Test
    void verifiesIdentityClaimsAndBuildsPrincipal() {
        ClinicalPrincipal principal = verifier.verify(token(TEST_SECRET, List.of("DOCTOR"), futureExpiration()));

        assertEquals("doctor@example.test", principal.subject());
        assertEquals("42", principal.userId());
        assertEquals("DOC-TEST-0042", principal.staffId());
        assertEquals(List.of("DOCTOR"), principal.roles().stream().sorted().toList());
    }

    @Test
    void rejectsExpiredToken() {
        assertThrows(RuntimeException.class,
                () -> verifier.verify(token(TEST_SECRET, List.of("DOCTOR"), new Date(0))));
    }

    @Test
    void rejectsTokenSignedByDifferentSecret() {
        assertThrows(RuntimeException.class,
                () -> verifier.verify(token("different-test-secret-with-more-than-32-bytes", List.of("DOCTOR"), futureExpiration())));
    }

    @Test
    void rejectsMalformedToken() {
        assertThrows(RuntimeException.class, () -> verifier.verify("not-a-jwt"));
    }

    private static Date futureExpiration() {
        return new Date(System.currentTimeMillis() + 60_000);
    }

    private static String token(String secret, List<String> roles, Date expiration) {
        return Jwts.builder()
                .subject("doctor@example.test")
                .claim("userId", "42")
                .claim("staffId", "DOC-TEST-0042")
                .claim("roles", roles)
                .issuedAt(new Date())
                .expiration(expiration)
                .signWith(Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8)))
                .compact();
    }
}