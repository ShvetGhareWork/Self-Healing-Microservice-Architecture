package com.example.clinical.service;

import com.example.clinical.dto.response.DiagnosticPdfUploadResponse.ExtractedAnalyteDto;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class DiagnosticPdfExtractorService {

    private static final Logger log = LoggerFactory.getLogger(DiagnosticPdfExtractorService.class);
    private static final String GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

    private static final Pattern PIPE_ROW_PATTERN = Pattern.compile(
            "^([^|\\n]{2,60})\\|([^|\\n]{1,40})\\|([^|\\n]{0,24})\\|([^|\\n]{0,40})\\|(NORMAL|LOW|HIGH|CRITICAL)\\s*$",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern SPACE_ROW_PATTERN = Pattern.compile(
            "^([A-Za-z][A-Za-z0-9\\s\\(\\)\\+\\-/]{2,45}?)\\s{2,}([0-9]+(?:\\.[0-9]+)?|[A-Za-z]+)\\s+([A-Za-z0-9/\\^\\*%µu]+)?\\s+([0-9]+(?:\\.[0-9]+)?\\s*-\\s*[0-9]+(?:\\.[0-9]+)?|Negative|Normal)\\s+(NORMAL|LOW|HIGH|CRITICAL)\\s*$",
            Pattern.CASE_INSENSITIVE
    );

    private final ObjectMapper objectMapper;
    private final String groqApiKey;
    private final String groqModel;
    private final HttpClient httpClient;

    public DiagnosticPdfExtractorService(
            ObjectMapper objectMapper,
            @Value("${groq.api.key:}") String groqApiKey,
            @Value("${groq.api.model:llama-3.1-8b-instant}") String groqModel) {
        this.objectMapper = objectMapper;
        this.groqApiKey = groqApiKey != null ? groqApiKey.trim() : "";
        this.groqModel = (groqModel != null && !groqModel.isBlank()) ? groqModel.trim() : "llama-3.1-8b-instant";
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    public record ExtractionResult(
            String extractionSource,
            String clinicalSummary,
            String impression,
            List<ExtractedAnalyteDto> analytes
    ) {
    }

    public ExtractionResult extractFromPdf(byte[] pdfBytes, String requestedItem) {
        String rawText = extractText(pdfBytes);
        if (rawText.isBlank()) {
            return new ExtractionResult(
                    "EMPTY_PDF",
                    "No extractable text found in uploaded PDF.",
                    "",
                    List.of()
            );
        }

        if (!groqApiKey.isBlank()) {
            try {
                ExtractionResult aiResult = extractWithGroq(rawText, requestedItem);
                if (aiResult != null && (!aiResult.analytes().isEmpty() || !aiResult.clinicalSummary().isBlank())) {
                    return aiResult;
                }
            } catch (Exception e) {
                log.warn("Groq extraction failed, falling back to deterministic PDF parser: {}", e.getMessage());
            }
        }

        return extractDeterministically(rawText, requestedItem);
    }

    private String extractText(byte[] pdfBytes) {
        try (PDDocument doc = Loader.loadPDF(pdfBytes)) {
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            String text = stripper.getText(doc);
            return text != null ? text.trim() : "";
        } catch (Exception e) {
            log.error("Failed to parse PDF with PDFBox: {}", e.getMessage());
            throw new IllegalArgumentException("Invalid or unreadable PDF file: " + e.getMessage());
        }
    }

    private ExtractionResult extractWithGroq(String rawText, String requestedItem) throws Exception {
        String truncated = rawText.length() > 12000 ? rawText.substring(0, 12000) : rawText;

        ObjectNode root = objectMapper.createObjectNode();
        root.put("model", groqModel);
        root.put("temperature", 0.1);
        ObjectNode responseFormat = root.putObject("response_format");
        responseFormat.put("type", "json_object");

        ArrayNode messages = root.putArray("messages");
        ObjectNode sys = messages.addObject();
        sys.put("role", "system");
        sys.put("content", """
                You are a clinical laboratory & radiology data extractor.
                Given raw text from a hospital diagnostic report PDF, extract structured results as strict JSON:
                {
                  "clinicalSummary": "2-3 concise sentences summarizing the patient's clinical condition and key abnormal findings.",
                  "impression": "Concise diagnostic impression or conclusion from the report.",
                  "analytes": [
                    {
                      "parameter": "Test or finding name",
                      "value": "Measured numeric or qualitative value",
                      "unit": "Unit (or empty string if none)",
                      "referenceRange": "Reference range (or empty string if none)",
                      "flag": "NORMAL | LOW | HIGH | CRITICAL"
                    }
                  ]
                }
                Always normalize flag to one of: NORMAL, LOW, HIGH, CRITICAL.
                """);

        ObjectNode usr = messages.addObject();
        usr.put("role", "user");
        usr.put("content", "Requested Order: " + (requestedItem != null ? requestedItem : "Diagnostic Study")
                + "\n\nReport Text:\n" + truncated);

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(GROQ_ENDPOINT))
                .timeout(Duration.ofSeconds(25))
                .header("Authorization", "Bearer " + groqApiKey)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(root)))
                .build();

        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new IllegalStateException("Groq API returned HTTP " + response.statusCode() + ": " + response.body());
        }

        JsonNode respJson = objectMapper.readTree(response.body());
        String contentStr = respJson.path("choices").path(0).path("message").path("content").asText("");
        if (contentStr.isBlank()) {
            throw new IllegalStateException("Empty Groq completion content");
        }

        JsonNode parsed = objectMapper.readTree(contentStr);
        String summary = parsed.path("clinicalSummary").asText("").trim();
        String impression = parsed.path("impression").asText("").trim();
        List<ExtractedAnalyteDto> analytes = new ArrayList<>();

        JsonNode arr = parsed.path("analytes");
        if (arr.isArray()) {
            for (JsonNode item : arr) {
                String param = item.path("parameter").asText("").trim();
                String val = item.path("value").asText("").trim();
                if (param.isEmpty() || val.isEmpty()) continue;
                analytes.add(new ExtractedAnalyteDto(
                        param,
                        val,
                        item.path("unit").asText("").trim(),
                        item.path("referenceRange").asText("").trim(),
                        normalizeFlag(item.path("flag").asText("NORMAL"))
                ));
            }
        }

        return new ExtractionResult("GROQ_AI (" + groqModel + ")", summary, impression, analytes);
    }

    private ExtractionResult extractDeterministically(String rawText, String requestedItem) {
        List<ExtractedAnalyteDto> analytes = new ArrayList<>();
        StringBuilder summaryBuf = new StringBuilder();
        StringBuilder impressionBuf = new StringBuilder();

        String[] lines = rawText.split("\\r?\\n");
        boolean inImpression = false;
        boolean inSummary = false;

        for (String rawLine : lines) {
            String line = rawLine.trim();
            if (line.isEmpty()) continue;

            String upper = line.toUpperCase(Locale.ROOT);
            if (upper.startsWith("IMPRESSION:") || upper.startsWith("CONCLUSION:")) {
                inImpression = true;
                inSummary = false;
                String rest = line.substring(line.indexOf(':') + 1).trim();
                if (!rest.isEmpty()) impressionBuf.append(rest).append(" ");
                continue;
            }
            if (upper.startsWith("CLINICAL SUMMARY:") || upper.startsWith("SUMMARY:") || upper.startsWith("FINDINGS:")) {
                inSummary = true;
                inImpression = false;
                String rest = line.substring(line.indexOf(':') + 1).trim();
                if (!rest.isEmpty()) summaryBuf.append(rest).append(" ");
                continue;
            }
            if (upper.startsWith("SIGNED BY:") || upper.startsWith("REPORTED BY:") || upper.startsWith("END OF REPORT")) {
                inImpression = false;
                inSummary = false;
                continue;
            }

            if (line.contains("|")) {
                String[] parts = line.split("\\|");
                if (parts.length == 5) {
                    String flagCandidate = parts[4].trim().toUpperCase(Locale.ROOT);
                    if (flagCandidate.equals("NORMAL") || flagCandidate.equals("LOW")
                            || flagCandidate.equals("HIGH") || flagCandidate.equals("CRITICAL")) {
                        String param = parts[0].trim();
                        String val = parts[1].trim();
                        if (!param.isEmpty() && !val.isEmpty() && !"PARAMETER".equalsIgnoreCase(param)) {
                            analytes.add(new ExtractedAnalyteDto(
                                    param,
                                    val,
                                    parts[2].trim(),
                                    parts[3].trim(),
                                    flagCandidate
                            ));
                            continue;
                        }
                    }
                }
            }

            Matcher spaceMatcher = SPACE_ROW_PATTERN.matcher(line);
            if (spaceMatcher.matches()) {
                analytes.add(new ExtractedAnalyteDto(
                        spaceMatcher.group(1).trim(),
                        spaceMatcher.group(2).trim(),
                        spaceMatcher.group(3) != null ? spaceMatcher.group(3).trim() : "",
                        spaceMatcher.group(4).trim(),
                        normalizeFlag(spaceMatcher.group(5))
                ));
                continue;
            }

            if (inImpression) {
                impressionBuf.append(line).append(" ");
            } else if (inSummary) {
                summaryBuf.append(line).append(" ");
            }
        }

        String impression = impressionBuf.toString().trim();
        String summary = summaryBuf.toString().trim();
        if (summary.isEmpty()) {
            long abnormalCount = analytes.stream()
                    .filter(a -> !"NORMAL".equalsIgnoreCase(a.flag()))
                    .count();
            if (!analytes.isEmpty()) {
                summary = String.format(
                        "Extracted %d parameter(s) for %s (%d abnormal/critical). %s",
                        analytes.size(),
                        requestedItem != null ? requestedItem : "diagnostic study",
                        abnormalCount,
                        impression.isEmpty() ? "" : impression
                ).trim();
            } else if (!impression.isEmpty()) {
                summary = impression;
            }
        }

        return new ExtractionResult("PDF_PARSER_FALLBACK", summary, impression, analytes);
    }

    private String normalizeFlag(String raw) {
        if (raw == null) return "NORMAL";
        String u = raw.trim().toUpperCase(Locale.ROOT);
        return switch (u) {
            case "LOW", "HIGH", "CRITICAL" -> u;
            default -> "NORMAL";
        };
    }
}
