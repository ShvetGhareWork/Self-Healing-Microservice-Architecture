package com.example.clinical.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Collection;
import java.util.Set;
import java.util.stream.Collectors;

@Component
public class IdentityJwtVerifier {

    private final SecretKey signingKey;

    public IdentityJwtVerifier(@Value("${jwt.secret-key}") String jwtSecretKey) {
        if (jwtSecretKey == null || jwtSecretKey.isBlank()) {
            throw new IllegalArgumentException("JWT_SECRET_KEY must be configured");
        }
        this.signingKey = Keys.hmacShaKeyFor(jwtSecretKey.getBytes(StandardCharsets.UTF_8));
    }

    public ClinicalPrincipal verify(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();

        if (Boolean.TRUE.equals(claims.get("mfaPending", Boolean.class))) {
            throw new IllegalArgumentException("MFA-pending tokens are not access tokens");
        }

        String subject = requiredText(claims.getSubject(), "sub");
        String userId = requiredText(claims.get("userId"), "userId");
        String staffId = optionalText(claims.get("staffId"));
        Object rolesClaim = claims.get("roles");
        if (rolesClaim == null) {
            return new ClinicalPrincipal(subject, userId, staffId, Set.of());
        }
        if (!(rolesClaim instanceof Collection<?> roleValues)) {
            throw new IllegalArgumentException("JWT roles claim is missing or invalid");
        }

        Set<String> roles = roleValues.isEmpty()
                ? Set.of()
                : roleValues.stream()
                        .map(role -> requiredText(role, "roles"))
                        .collect(Collectors.toUnmodifiableSet());

        return new ClinicalPrincipal(subject, userId, staffId, roles);
    }

    private String optionalText(Object value) {
        return value == null ? "" : value.toString();
    }

    private String requiredText(Object value, String claimName) {
        if (value == null || value.toString().isBlank()) {
            throw new IllegalArgumentException("JWT " + claimName + " claim is missing or invalid");
        }
        return value.toString();
    }
}