package com.example.gateway.filter;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class JwtAuthGatewayFilterTest {

    @Test
    void prodProfileRejectsDefaultPlaceholderSecret() {
        MockEnvironment env = new MockEnvironment().withProperty("spring.profiles.active", "prod");
        JwtAuthGatewayFilter filter = new JwtAuthGatewayFilter(env);
        ReflectionTestUtils.setField(filter, "jwtSecretKey", "replace-with-at-least-32-bytes-production-jwt-secret");

        assertThrows(IllegalStateException.class, filter::validateJwtSecretInProd);
    }

    @Test
    void prodProfileAcceptsStrongSecret() {
        MockEnvironment env = new MockEnvironment().withProperty("spring.profiles.active", "prod");
        JwtAuthGatewayFilter filter = new JwtAuthGatewayFilter(env);
        ReflectionTestUtils.setField(
                filter,
                "jwtSecretKey",
                "9f8e7d6c5b4a392817263544536271809f8e7d6c5b4a39281726354453627180"
        );

        assertDoesNotThrow(filter::validateJwtSecretInProd);
    }
}
