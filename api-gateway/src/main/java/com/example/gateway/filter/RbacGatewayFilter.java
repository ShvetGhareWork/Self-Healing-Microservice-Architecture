package com.example.gateway.filter;

import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;

@Component
public class RbacGatewayFilter implements GlobalFilter, Ordered {

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        String path = request.getURI().getPath();

        // 1. Skip OPTIONS preflight and public routes (already handled by JwtAuthGatewayFilter)
        if (request.getMethod() == HttpMethod.OPTIONS || isPublic(path)) {
            return chain.filter(exchange);
        }

        // 2. Read the trusted X-User-Roles header set by JwtAuthGatewayFilter
        String rolesHeader = request.getHeaders().getFirst("X-User-Roles");
        Set<String> roles = parseRoles(rolesHeader);

        // 3. Rule A: /admin/patients/** allows ADMIN, ADMINISTRATIVE, DOCTOR, NURSE
        if (path.startsWith("/admin/patients")) {
            if (!hasAnyRole(roles, "ADMIN", "ADMINISTRATIVE", "DOCTOR", "NURSE")) {
                return onForbidden(exchange, "Staff clearance required to access patient admission records");
            }
            return chain.filter(exchange);
        }

        // 4. Rule B: All other /admin/** routes (staff management, analytics) require ADMIN or ADMINISTRATIVE
        if (path.startsWith("/admin")) {
            if (!hasAnyRole(roles, "ADMIN", "ADMINISTRATIVE")) {
                return onForbidden(exchange, "Administrator role required");
            }
            return chain.filter(exchange);
        }

        // 5. Rule C: /clinical/** is strictly for clinical & admin staff (never PATIENT)
        if (path.startsWith("/clinical")) {
            if (!hasAnyRole(roles, "DOCTOR", "NURSE", "ADMIN", "ADMINISTRATIVE", "PATHOLOGIST", "LAB_TECHNICIAN")) {
                return onForbidden(exchange, "Clinical clearance required");
            }
            return chain.filter(exchange);
        }

        // 6. Rule D: Full patient directory (GET /patients) is staff-only; patients must use /patients/me
        if (path.equals("/patients") && request.getMethod() == HttpMethod.GET) {
            if (isOnlyPatient(roles)) {
                return onForbidden(exchange, "Patients cannot list all hospital patients; use /patients/me");
            }
        }

        return chain.filter(exchange);
    }

    private boolean isPublic(String path) {
        return path.startsWith("/auth/")
                || path.startsWith("/public/")
                || path.startsWith("/login/")
                || path.startsWith("/oauth2/")
                || path.startsWith("/actuator/")
                || path.startsWith("/fallback/");
    }

    private Set<String> parseRoles(String rolesHeader) {
        if (rolesHeader == null || rolesHeader.isBlank()) {
            return Set.of();
        }
        return Arrays.stream(rolesHeader.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toSet());
    }

    private boolean hasAnyRole(Set<String> userRoles, String... allowed) {
        for (String role : allowed) {
            if (userRoles.contains(role)) {
                return true;
            }
        }
        return false;
    }

    private boolean isOnlyPatient(Set<String> roles) {
        return roles.size() == 1 && roles.contains("PATIENT");
    }

    private Mono<Void> onForbidden(ServerWebExchange exchange, String message) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(HttpStatus.FORBIDDEN);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        String body = "{\"status\":403,\"error\":\"Forbidden\",\"message\":\"" + message + "\"}";
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        return response.writeWith(Mono.just(response.bufferFactory().wrap(bytes)));
    }

    @Override
    public int getOrder() {
        // Must run AFTER JwtAuthGatewayFilter (-100) so X-User-Roles is already populated
        return -90;
    }
}