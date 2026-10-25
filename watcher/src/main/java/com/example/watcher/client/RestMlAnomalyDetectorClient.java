package com.example.watcher.client;

import com.example.watcher.exception.MlDetectorException;
import com.example.watcher.model.AnomalyResponse;
import com.example.watcher.model.DetectorHealthResponse;
import com.example.watcher.model.MlTelemetryRequest;
import com.example.watcher.model.TelemetryRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.net.SocketTimeoutException;
import java.net.http.HttpTimeoutException;
import java.util.concurrent.TimeoutException;
import java.util.function.Supplier;

@Component
public class RestMlAnomalyDetectorClient implements MlAnomalyDetectorClient {

    private static final Logger logger = LoggerFactory.getLogger(RestMlAnomalyDetectorClient.class);

    private final RestClient restClient;

    public RestMlAnomalyDetectorClient(RestClient mlRestClient) {
        this.restClient = mlRestClient;
    }

    @Override
    public AnomalyResponse predict(TelemetryRequest telemetry) {
        AnomalyResponse response = execute("prediction", () -> restClient.post()
                .uri("/predict")
            .body(MlTelemetryRequest.from(telemetry))
                .retrieve()
                .body(AnomalyResponse.class));

        if (response == null
                || response.serviceName() == null
                || response.anomaly() == null
                || response.anomalyScore() == null
                || !Double.isFinite(response.anomalyScore())
                || response.detector() == null
                || response.modelVersion() == null) {
            throw invalidResponse();
        }
        return response;
    }

    @Override
    public DetectorHealthResponse health() {
        DetectorHealthResponse response = execute("health check", () -> restClient.get()
                .uri("/health")
                .retrieve()
                .body(DetectorHealthResponse.class));

        if (response == null || response.status() == null || response.modelLoaded() == null) {
            throw invalidResponse();
        }
        if (!response.modelLoaded()) {
            throw new MlDetectorException(
                    "DETECTOR_UNAVAILABLE",
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "ML anomaly detector is not ready");
        }
        return response;
    }

    private <T> T execute(String operation, Supplier<T> request) {
        try {
            return request.get();
        } catch (RestClientResponseException exception) {
            HttpStatus status = HttpStatus.valueOf(exception.getStatusCode().value());
            logger.warn("ML detector {} returned HTTP {}", operation, status.value());
            if (status.is4xxClientError()) {
                throw new MlDetectorException(
                        "ML_SERVICE_REJECTED",
                        HttpStatus.BAD_GATEWAY,
                        "ML anomaly detector rejected the request");
            }
            throw new MlDetectorException(
                    "DETECTOR_UNAVAILABLE",
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "ML anomaly detector is unavailable");
        } catch (ResourceAccessException exception) {
            if (isTimeout(exception)) {
                logger.warn("ML detector {} timed out", operation, exception);
                throw new MlDetectorException(
                        "DETECTOR_TIMEOUT",
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "ML anomaly detector timed out");
            }
            logger.warn("ML detector {} could not be reached", operation, exception);
            throw new MlDetectorException(
                    "DETECTOR_UNAVAILABLE",
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "ML anomaly detector is unavailable");
        } catch (RestClientException exception) {
            logger.warn("ML detector returned an unreadable response for {}", operation, exception);
            throw invalidResponse();
        }
    }

    private boolean isTimeout(Throwable exception) {
        for (Throwable cause = exception; cause != null; cause = cause.getCause()) {
            if (cause instanceof HttpTimeoutException
                    || cause instanceof SocketTimeoutException
                    || cause instanceof TimeoutException) {
                return true;
            }
            String message = cause.getMessage();
            if (message != null && message.toLowerCase().contains("timed out")) {
                return true;
            }
        }
        return false;
    }

    private MlDetectorException invalidResponse() {
        return new MlDetectorException(
                "ML_RESPONSE_INVALID",
                HttpStatus.BAD_GATEWAY,
                "ML anomaly detector returned an invalid response");
    }
}