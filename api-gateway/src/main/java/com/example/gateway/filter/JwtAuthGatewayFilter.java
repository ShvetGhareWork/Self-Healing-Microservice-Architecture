package com.example.gateway.filter;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.List;

@Component
public class JwtAuthGatewayFilter implements GlobalFilter, Ordered {

    @Value("${jwt.secretKey}")
    private String jwtSecretKey;

    private final Environment environment;

    public JwtAuthGatewayFilter(Environment environment) {
        this.environment = environment;
    }

    @PostConstruct
    void validateJwtSecretInProd() {
        boolean isProd = List.of(environment.getActiveProfiles()).contains("prod");
        if (!isProd) {
            return;
        }
        if (jwtSecretKey == null || jwtSecretKey.isBlank() || jwtSecretKey.length() < 32
                || jwtSecretKey.contains("replace-with")
                || jwtSecretKey.startsWith("asdfhads9f67")) {
            throw new IllegalStateException(
                    "Production startup blocked: JWT_SECRET_KEY must be a strong, non-default secret (>= 32 chars).");
        }
    }

    // Routes that do NOT require a JWT token
    private static final List<String> PUBLIC_PREFIXES = List.of(
            "/auth/",
            "/public/",
            "/login/",
            "/oauth2/",
            "/actuator/",
            "/fallback/"
    );

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        String path = request.getURI().getPath();

        // 1. Always allow CORS preflight (OPTIONS) and public endpoints
        if (request.getMethod() == HttpMethod.OPTIONS || isPublicPath(path)) {
            return chain.filter(exchange);
        }

        // 2. Check for "Authorization: Bearer <token>"
        String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return onUnauthorized(exchange, "Missing or invalid Authorization header");
        }

        String token = authHeader.substring(7);

        // 3. Parse & verify signature + expiration
        Claims claims;
        try {
            SecretKey key = Keys.hmacShaKeyFor(jwtSecretKey.getBytes(StandardCharsets.UTF_8));
            claims = Jwts.parser()
                    .verifyWith(key)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
        } catch (JwtException | IllegalArgumentException e) {
            return onUnauthorized(exchange, "Invalid or expired JWT token");
        }

        // 4. Extract trusted claims and forward them as headers to microservices
        //    First strip any client-spoofed X-User-* headers!
        String userId = claims.get("userId", String.class);
        String username = claims.getSubject();
        List<?> rolesList = claims.get("roles", List.class);
        String rolesHeader = rolesList != null
                ? String.join(",", rolesList.stream().map(String::valueOf).toList())
                : "";

        ServerHttpRequest mutatedRequest = request.mutate()
                .headers(h -> {
                    h.remove("X-User-Id");
                    h.remove("X-User-Name");
                    h.remove("X-User-Roles");
                })
                .header("X-User-Id", userId != null ? userId : "")
                .header("X-User-Name", username != null ? username : "")
                .header("X-User-Roles", rolesHeader)
                .build();

        return chain.filter(exchange.mutate().request(mutatedRequest).build());
    }

    private boolean isPublicPath(String path) {
        return PUBLIC_PREFIXES.stream().anyMatch(path::startsWith);
    }

    private Mono<Void> onUnauthorized(ServerWebExchange exchange, String message) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(HttpStatus.UNAUTHORIZED);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        String body = "{\"status\":401,\"error\":\"Unauthorized\",\"message\":\"" + message + "\"}";
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        return response.writeWith(Mono.just(response.bufferFactory().wrap(bytes)));
    }

    @Override
    public int getOrder() {
        // Run very early, before routing & circuit breaker filters
        return -100;
    }
}