package com.example.gateway.filter;

import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Component
public class RateLimitGatewayFilter implements GlobalFilter, Ordered {

    private static final long WINDOW_MS = 60_000L; // 1 minute window
    private static final int AUTH_LIMIT_PER_MIN = 20;
    private static final int API_LIMIT_PER_MIN = 120;

    private static class WindowCounter {
        long windowStart;
        final AtomicInteger count = new AtomicInteger(0);

        WindowCounter(long windowStart) {
            this.windowStart = windowStart;
        }
    }

    private final Map<String, WindowCounter> counters = new ConcurrentHashMap<>();

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String path = exchange.getRequest().getURI().getPath();

        // Never rate-limit Prometheus /health scrapes
        if (path.startsWith("/actuator")) {
            return chain.filter(exchange);
        }

        String clientIp = extractClientIp(exchange);
        boolean isAuthRoute = path.startsWith("/auth/");
        int limit = isAuthRoute ? AUTH_LIMIT_PER_MIN : API_LIMIT_PER_MIN;
        String bucketKey = clientIp + ":" + (isAuthRoute ? "AUTH" : "API");

        long now = System.currentTimeMillis();
        WindowCounter counter = counters.compute(bucketKey, (key, existing) -> {
            if (existing == null || (now - existing.windowStart) >= WINDOW_MS) {
                return new WindowCounter(now);
            }
            return existing;
        });

        int currentCount = counter.count.incrementAndGet();
        if (currentCount > limit) {
            return onTooManyRequests(exchange);
        }

        return chain.filter(exchange);
    }

    private String extractClientIp(ServerWebExchange exchange) {
        String forwarded = exchange.getRequest().getHeaders().getFirst("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        var remote = exchange.getRequest().getRemoteAddress();
        return remote != null ? remote.getAddress().getHostAddress() : "unknown";
    }

    private Mono<Void> onTooManyRequests(ServerWebExchange exchange) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(HttpStatus.TOO_MANY_REQUESTS);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        response.getHeaders().set("Retry-After", "60");
        String body = "{\"status\":429,\"error\":\"Too Many Requests\",\"message\":\"Rate limit exceeded. Please wait before retrying.\"}";
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        return response.writeWith(Mono.just(response.bufferFactory().wrap(bytes)));
    }

    @Override
    public int getOrder() {
        // Run right after CorrelationIdFilter (-200), before JWT parsing (-100),
        // so DDoS / spam doesn't waste CPU verifying JWT signatures.
        return -150;
    }
}