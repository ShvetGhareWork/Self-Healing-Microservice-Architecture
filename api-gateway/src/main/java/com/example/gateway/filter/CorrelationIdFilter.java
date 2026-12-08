package com.example.gateway.filter;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.UUID;

@Component
public class CorrelationIdFilter implements GlobalFilter, Ordered {

    private static final Logger log = LoggerFactory.getLogger(CorrelationIdFilter.class);
    public static final String CORRELATION_ID_HEADER = "X-Correlation-Id";

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        long startTimeMs = System.currentTimeMillis();

        // 1. Reuse existing X-Correlation-Id if present, otherwise generate a short 8-char ID
        String existingId = exchange.getRequest().getHeaders().getFirst(CORRELATION_ID_HEADER);
        String correlationId = (existingId != null && !existingId.isBlank())
                ? existingId
                : UUID.randomUUID().toString().substring(0, 8);

        // 2. Attach correlationId to the downstream request
        ServerHttpRequest mutatedRequest = exchange.getRequest().mutate()
                .header(CORRELATION_ID_HEADER, correlationId)
                .build();

        // 3. Also echo correlationId back in the response headers to the client
        exchange.getResponse().getHeaders().set(CORRELATION_ID_HEADER, correlationId);

        String method = mutatedRequest.getMethod().name();
        String path = mutatedRequest.getURI().getPath();

        // 4. Execute downstream chain, then log status + latency once complete
        return chain.filter(exchange.mutate().request(mutatedRequest).build())
                .then(Mono.fromRunnable(() -> {
                    long durationMs = System.currentTimeMillis() - startTimeMs;
                    var statusCode = exchange.getResponse().getStatusCode();
                    int status = statusCode != null ? statusCode.value() : 0;

                    // Skip noisy Prometheus /actuator scrapes from cluttering info logs
                    if (!path.startsWith("/actuator")) {
                        log.info("[corrId={}] {} {} -> {} ({} ms)",
                                correlationId, method, path, status, durationMs);
                    }
                }));
    }

    @Override
    public int getOrder() {
        // Run FIRST (-200), even before JwtAuthGatewayFilter (-100),
        // so 401/403 rejections also get a correlation ID and latency log.
        return -200;
    }
}