package com.example.patient.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class PatientAiIntakeService {

    private static final Logger log = LoggerFactory.getLogger(PatientAiIntakeService.class);
    private static final String GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

    private static final String SYSTEM_PROMPT = """
            You are a hospital clinical intake extraction assistant. Extract all available patient personal, contact,
            emergency contact, guardian, medical history (conditions, medications, allergies, family history, lifestyle),
            vitals, admission, insurance/government scheme, and special requirement details into a single flat/structured JSON object.
            Return ONLY valid JSON with these optional keys (omit or null any unknown field):
            {
              "firstName": string, "middleName": string, "lastName": string, "previousName": string,
              "birthDate": "YYYY-MM-DD", "gender": "Male|Female|Other", "sexAssignedAtBirth": string,
              "bloodGroup": "A_POSITIVE|A_NEGATIVE|B_POSITIVE|B_NEGATIVE|AB_POSITIVE|AB_NEGATIVE|O_POSITIVE|O_NEGATIVE|UNKNOWN",
              "maritalStatus": string, "nationality": string, "religion": string,
              "preferredLanguage": string, "occupation": string, "employerName": string,
              "idType": "AADHAAR|PASSPORT|VOTER_ID|DRIVING_LICENSE|OTHER", "idNumber": string,
              "primaryMobile": string, "alternateMobile": string, "email": string,
              "communicationPreference": "Phone|SMS|Email",
              "permanentAddress": { "houseFlatNo": string, "streetLocality": string, "landmark": string, "cityVillage": string, "district": string, "state": string, "pinCode": string, "country": string },
              "emergencyContact1": { "name": string, "relationship": string, "primaryPhone": string, "email": string },
              "allergyStatus": "UNKNOWN|NO_KNOWN_ALLERGIES|HAS_ALLERGIES",
              "allergies": [ { "category": "Drug|Food|Environmental|Latex|Other", "trigger": string, "reaction": string, "severity": "Mild|Moderate|Severe" } ],
              "existingConditions": [ { "name": string, "status": string, "currentTreatment": string } ],
              "medications": [ { "name": string, "dosage": string, "frequency": string, "route": string } ],
              "vitals": { "temperature": string, "bp": string, "heartRate": string, "respiratoryRate": string, "spo2": string, "heightCm": string, "weightKg": string, "bloodGlucose": string },
              "admission": { "admissionType": "EMERGENCY|ELECTIVE|URGENT", "admissionCategory": "MEDICAL|SURGICAL|MATERNITY|PEDIATRIC|ICU", "department": string, "chiefComplaint": string, "provisionalDiagnosis": string, "admittingReason": string },
              "insurance": { "provider": string, "policyNumber": string, "tpaName": string, "schemeName": string, "beneficiaryId": string },
              "specialRequirements": { "mobilityAssistance": string, "dietaryRequirements": string, "isolationPrecautions": string, "fallRisk": boolean }
            }
            """;

    private final ObjectMapper objectMapper;
    private final String groqApiKey;
    private final String groqModel;
    private final String groqVisionModel;
    private final HttpClient httpClient;

    public PatientAiIntakeService(
            ObjectMapper objectMapper,
            @Value("${groq.api.key:}") String groqApiKey,
            @Value("${groq.api.model:llama-3.1-8b-instant}") String groqModel,
            @Value("${groq.api.vision-model:meta-llama/llama-4-scout-17b-16e-instruct}") String groqVisionModel) {
        this.objectMapper = objectMapper;
        this.groqApiKey = groqApiKey != null ? groqApiKey.trim() : "";
        this.groqModel = (groqModel != null && !groqModel.isBlank()) ? groqModel.trim() : "llama-3.1-8b-instant";
        this.groqVisionModel = (groqVisionModel != null && !groqVisionModel.isBlank())
                ? groqVisionModel.trim()
                : "meta-llama/llama-4-scout-17b-16e-instruct";
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .build();
    }

    public Map<String, Object> extractFromText(String rawText) {
        if (rawText == null || rawText.isBlank()) {
            throw new IllegalArgumentException("Input text must not be empty");
        }
        if (!groqApiKey.isEmpty()) {
            try {
                Map<String, Object> groqResult = callGroqText(rawText);
                if (!groqResult.isEmpty()) {
                    groqResult.put("_extractionSource", "GROQ_AI_TEXT");
                    return groqResult;
                }
            } catch (Exception ex) {
                log.warn("Groq text intake extraction failed, falling back to heuristic parser: {}", ex.getMessage());
            }
        }
        Map<String, Object> fallback = heuristicExtract(rawText);
        fallback.put("_extractionSource", "HEURISTIC_FALLBACK");
        return fallback;
    }

    public Map<String, Object> extractFromImage(MultipartFile image) throws IOException {
        if (image == null || image.isEmpty()) {
            throw new IllegalArgumentException("Image file is required");
        }
        String mimeType = image.getContentType() != null ? image.getContentType() : "image/png";
        String base64 = Base64.getEncoder().encodeToString(image.getBytes());
        String dataUrl = "data:" + mimeType + ";base64," + base64;

        if (!groqApiKey.isEmpty()) {
            try {
                Map<String, Object> visionResult = callGroqVision(dataUrl, image.getOriginalFilename());
                if (!visionResult.isEmpty()) {
                    visionResult.put("_extractionSource", "GROQ_AI_VISION");
                    return visionResult;
                }
            } catch (Exception ex) {
                log.warn("Groq vision intake extraction failed: {}", ex.getMessage());
            }
        }

        Map<String, Object> fallback = new LinkedHashMap<>();
        fallback.put("_extractionSource", "IMAGE_RECEIVED_NO_GROQ_KEY");
        fallback.put("_fileName", image.getOriginalFilename());
        fallback.put("_warning", "GROQ_API_KEY is not configured; image attached for manual review.");
        return fallback;
    }

    private Map<String, Object> callGroqText(String rawText) throws Exception {
        ObjectNode body = objectMapper.createObjectNode();
        body.put("model", groqModel);
        body.put("temperature", 0.1);
        ObjectNode responseFormat = body.putObject("response_format");
        responseFormat.put("type", "json_object");

        ArrayNode messages = body.putArray("messages");
        messages.addObject().put("role", "system").put("content", SYSTEM_PROMPT);
        messages.addObject().put("role", "user").put("content", "Extract patient intake information:\n\n" + rawText);

        return executeGroqRequest(body);
    }

    private Map<String, Object> callGroqVision(String dataUrl, String fileName) throws Exception {
        ObjectNode body = objectMapper.createObjectNode();
        body.put("model", groqVisionModel);
        body.put("temperature", 0.1);
        ObjectNode responseFormat = body.putObject("response_format");
        responseFormat.put("type", "json_object");

        ArrayNode messages = body.putArray("messages");
        messages.addObject().put("role", "system").put("content", SYSTEM_PROMPT);

        ObjectNode userMsg = messages.addObject();
        userMsg.put("role", "user");
        ArrayNode contentArr = userMsg.putArray("content");
        contentArr.addObject()
                .put("type", "text")
                .put("text", "Extract all patient demographics, medical history, vitals, medications, allergies, and insurance details from this uploaded medical/identity image (" + fileName + ").");
        ObjectNode imagePart = contentArr.addObject();
        imagePart.put("type", "image_url");
        imagePart.putObject("image_url").put("url", dataUrl);

        return executeGroqRequest(body);
    }

    private Map<String, Object> executeGroqRequest(ObjectNode body) throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(GROQ_ENDPOINT))
                .timeout(Duration.ofSeconds(30))
                .header("Authorization", "Bearer " + groqApiKey)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                .build();

        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new IllegalStateException("Groq API returned HTTP " + response.statusCode() + ": " + response.body());
        }

        JsonNode root = objectMapper.readTree(response.body());
        String content = root.path("choices").path(0).path("message").path("content").asText("");
        if (content.isBlank()) {
            return new LinkedHashMap<>();
        }
        return objectMapper.readValue(content, new TypeReference<>() {});
    }

    /**
     * Deterministic regex/keyword fallback when GROQ_API_KEY is not set (e.g., offline dev/CI).
     */
    public Map<String, Object> heuristicExtract(String rawText) {
        Map<String, Object> result = new LinkedHashMap<>();

        // 1. Core Identification
        String firstName = extractLineField(rawText, "First\\s*Name");
        String middleName = extractLineField(rawText, "Middle\\s*Name");
        String lastName = extractLineField(rawText, "Last\\s*Name");
        if (firstName != null) result.put("firstName", firstName);
        if (middleName != null && !middleName.equalsIgnoreCase("None")) result.put("middleName", middleName);
        if (lastName != null) result.put("lastName", lastName);

        if (firstName == null) {
            Matcher nameMatcher = Pattern.compile("(?i)(?:patient\\s*name|name)\\s*[:\\-]\\s*([A-Za-z][A-Za-z \\t\\.]{1,60})").matcher(rawText);
            if (nameMatcher.find()) {
                String[] parts = nameMatcher.group(1).trim().split("\\s+");
                if (parts.length >= 1) result.put("firstName", parts[0]);
                if (parts.length == 2) result.put("lastName", parts[1]);
                if (parts.length >= 3) {
                    result.put("middleName", parts[1]);
                    result.put("lastName", parts[parts.length - 1]);
                }
            }
        }

        String prevName = extractLineField(rawText, "Previous\\s*Name");
        if (prevName != null && !prevName.equalsIgnoreCase("None")) result.put("previousName", prevName);

        // Date of Birth (supports YYYY-MM-DD and "14 May 1988")
        String dobRaw = extractLineField(rawText, "(?:Date\\s*of\\s*Birth|Birth\\s*Date|DOB)");
        if (dobRaw != null) {
            String isoDob = normalizeDateToIso(dobRaw);
            if (isoDob != null) result.put("birthDate", isoDob);
        }

        String sex = extractLineField(rawText, "Sex\\s*Assigned\\s*at\\s*Birth");
        String gender = extractLineField(rawText, "Gender");
        if (sex != null) {
            result.put("sexAssignedAtBirth", sex);
            if (gender == null) gender = sex;
        }
        if (gender == null) {
            Matcher gm = Pattern.compile("(?i)\\b(male|female|other)\\b").matcher(rawText);
            if (gm.find()) gender = gm.group(1).substring(0, 1).toUpperCase() + gm.group(1).substring(1).toLowerCase();
        }
        if (gender != null) result.put("gender", gender);

        Matcher bgMatcher = Pattern.compile("(?i)\\b(AB|A|B|O)\\s*([+-])(?=\\s|$|[,;])").matcher(rawText);
        if (bgMatcher.find()) {
            result.put("bloodGroup", bgMatcher.group(1).toUpperCase() + "_" + (bgMatcher.group(2).equals("+") ? "POSITIVE" : "NEGATIVE"));
        }

        putIfPresent(result, "maritalStatus", extractLineField(rawText, "Marital\\s*Status"));
        putIfPresent(result, "nationality", extractLineField(rawText, "Nationality"));
        putIfPresent(result, "religion", extractLineField(rawText, "Religion"));
        putIfPresent(result, "preferredLanguage", extractLineField(rawText, "Preferred\\s*Language"));
        putIfPresent(result, "occupation", extractLineField(rawText, "Occupation"));
        putIfPresent(result, "employerName", extractLineField(rawText, "Employer\\s*Name"));

        String idType = extractLineField(rawText, "ID\\s*Type");
        if (idType != null) {
            String normId = idType.toUpperCase().replace(" ", "_");
            if (normId.contains("AADHAAR")) normId = "AADHAAR";
            else if (normId.contains("PASSPORT")) normId = "PASSPORT";
            else if (normId.contains("VOTER")) normId = "VOTER_ID";
            else if (normId.contains("DRIV")) normId = "DRIVING_LICENSE";
            result.put("idType", normId);
        }
        putIfPresent(result, "idNumber", extractLineField(rawText, "ID\\s*Number"));

        // 2. Contacts & Address
        String primaryMob = extractLineField(rawText, "Primary\\s*Mobile");
        if (primaryMob != null) {
            result.put("primaryMobile", primaryMob);
        } else {
            Matcher pm = Pattern.compile("(?:\\+91[-\\s]?)?([6-9]\\d{9})").matcher(rawText);
            if (pm.find()) result.put("primaryMobile", pm.group(1));
        }
        putIfPresent(result, "alternateMobile", extractLineField(rawText, "Alternate\\s*Mobile"));

        String commPref = extractLineField(rawText, "Communication\\s*Preference");
        if (commPref != null) {
            if (commPref.toLowerCase().contains("sms")) result.put("communicationPreference", "SMS");
            else if (commPref.toLowerCase().contains("email")) result.put("communicationPreference", "Email");
            else result.put("communicationPreference", "Phone");
        }

        Matcher emailMatcher = Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}").matcher(rawText);
        if (emailMatcher.find()) {
            result.put("email", emailMatcher.group());
        }

        String permAddr = extractLineField(rawText, "Permanent\\s*Address");
        if (permAddr != null) {
            Map<String, Object> addrMap = new LinkedHashMap<>();
            String[] parts = permAddr.split(",");
            if (parts.length >= 1) addrMap.put("houseFlatNo", parts[0].trim());
            if (parts.length >= 2) addrMap.put("streetLocality", parts[1].trim() + (parts.length >= 3 ? ", " + parts[2].trim() : ""));
            Matcher pinM = Pattern.compile("\\b(\\d{6})\\b").matcher(permAddr);
            if (pinM.find()) addrMap.put("pinCode", pinM.group(1));
            Matcher distM = Pattern.compile("(?i)District\\s+([A-Za-z\\s]+?)(?:,|$)").matcher(permAddr);
            if (distM.find()) addrMap.put("district", distM.group(1).trim());
            for (String p : parts) {
                String pt = p.trim();
                if (pt.matches("(?i).*(Maharashtra|Karnataka|Gujarat|Delhi|Tamil Nadu|Kerala|Telangana).*")) {
                    addrMap.put("state", pt.replaceAll("[-–]\\s*\\d{6}", "").trim());
                }
                if (pt.equalsIgnoreCase("India")) addrMap.put("country", "India");
                if (pt.toLowerCase().contains("near ")) addrMap.put("landmark", pt);
                if (pt.toLowerCase().contains("vasai") || pt.toLowerCase().contains("mumbai") || pt.toLowerCase().contains("pune")) {
                    addrMap.putIfAbsent("cityVillage", pt);
                }
            }
            result.put("permanentAddress", addrMap);
        }

        // 3. Emergency Contacts (Primary & Secondary)
        Map<String, Object> ec1 = extractContactBlock(rawText, "Primary\\s*Contact", "Secondary\\s*Contact");
        if (!ec1.isEmpty()) result.put("emergencyContact1", ec1);
        Map<String, Object> ec2 = extractContactBlock(rawText, "Secondary\\s*Contact", "4\\.\\s*Patient\\s*Guardian");
        if (!ec2.isEmpty()) result.put("emergencyContact2", ec2);

        // 4. Vitals
        Map<String, Object> vitals = new LinkedHashMap<>();
        Matcher bpMatcher = Pattern.compile("(?i)(?:bp|blood\\s*pressure)\\s*[:\\-]?\\s*(\\d{2,3}/\\d{2,3})").matcher(rawText);
        if (bpMatcher.find()) vitals.put("bp", bpMatcher.group(1));
        Matcher spo2Matcher = Pattern.compile("(?i)(?:spo2|oxygen)\\s*[:\\-]?\\s*(\\d{2,3})\\s*%?").matcher(rawText);
        if (spo2Matcher.find()) vitals.put("spo2", spo2Matcher.group(1));
        Matcher hrMatcher = Pattern.compile("(?i)(?:hr|heart\\s*rate|pulse)\\s*[:\\-]?\\s*(\\d{2,3})").matcher(rawText);
        if (hrMatcher.find()) vitals.put("heartRate", hrMatcher.group(1));
        if (!vitals.isEmpty()) result.put("vitals", vitals);

        // 5. Medical Profile (Allergies, Conditions, Medications, Family History, Lifestyle)
        String allergyStatusLine = extractLineField(rawText, "Allergy\\s*Status");
        if (rawText.toLowerCase().contains("no known allergies") || rawText.toLowerCase().contains("nka")) {
            result.put("allergyStatus", "NO_KNOWN_ALLERGIES");
        } else if (allergyStatusLine != null && allergyStatusLine.toLowerCase().contains("has")) {
            result.put("allergyStatus", "HAS_ALLERGIES");
        }

        String allergiesSection = extractSectionBlock(rawText, "Allergies:", "Family History:");
        if (allergiesSection != null && !allergiesSection.isBlank()) {
            result.put("allergyStatus", "HAS_ALLERGIES");
            result.put("allergyDetailsText", allergiesSection.replaceAll("\\s*\\n\\s*[•\\-]?\\s*", "; ").replaceAll("^;\\s*", "").trim());
        } else {
            Matcher allergyMatcher = Pattern.compile("(?i)allerg(?:y|ies)\\s*[:\\-]\\s*([^\\n.;]+)").matcher(rawText);
            if (allergyMatcher.find()) {
                result.put("allergyStatus", "HAS_ALLERGIES");
                List<Map<String, Object>> allergyList = new ArrayList<>();
                allergyList.add(Map.of("category", "Drug", "trigger", allergyMatcher.group(1).trim(), "reaction", "Reported", "severity", "Moderate"));
                result.put("allergies", allergyList);
            }
        }

        String conditionsSection = extractSectionBlock(rawText, "Existing Conditions:", "Current Medications:");
        if (conditionsSection != null && !conditionsSection.isBlank()) {
            result.put("existingConditionsText", conditionsSection.replaceAll("\\s*\\n\\s*[•\\-]?\\s*", "; ").replaceAll("^;\\s*", "").trim());
        }

        String medsSection = extractSectionBlock(rawText, "Current Medications:", "Allergies:");
        if (medsSection != null && !medsSection.isBlank()) {
            result.put("currentMedicationsText", medsSection.replaceAll("\\s*\\n\\s*[•\\-]?\\s*", "; ").replaceAll("^;\\s*", "").trim());
        }

        // Lifestyle
        Map<String, Object> lifestyle = new LinkedHashMap<>();
        String smokingLine = extractLineField(rawText, "Smoking");
        if (smokingLine != null) {
            if (smokingLine.toLowerCase().contains("former")) lifestyle.put("smokingStatus", "Former");
            else if (smokingLine.toLowerCase().contains("current")) lifestyle.put("smokingStatus", "Current");
            else lifestyle.put("smokingStatus", "Never");
        }
        String alcoholLine = extractLineField(rawText, "Alcohol");
        if (alcoholLine != null) {
            if (alcoholLine.toLowerCase().contains("former")) lifestyle.put("alcoholStatus", "Former");
            else if (alcoholLine.toLowerCase().contains("never") || alcoholLine.toLowerCase().contains("none")) lifestyle.put("alcoholStatus", "Never");
            else lifestyle.put("alcoholStatus", "Current");
        }
        String dietLine = extractLineField(rawText, "Diet");
        if (dietLine != null) {
            if (dietLine.toLowerCase().contains("vegan")) lifestyle.put("dietaryPreference", "Vegan");
            else if (dietLine.toLowerCase().contains("non-veg")) lifestyle.put("dietaryPreference", "Non-vegetarian");
            else lifestyle.put("dietaryPreference", "Vegetarian");
        }
        if (!lifestyle.isEmpty()) result.put("lifestyle", lifestyle);

        // Family history
        String familySection = extractSectionBlock(rawText, "Family History:", "Lifestyle:");
        if (familySection != null) {
            Map<String, Object> fh = new LinkedHashMap<>();
            String low = familySection.toLowerCase();
            fh.put("diabetes", low.contains("diabetes") ? "Yes" : "Unknown");
            fh.put("hypertension", low.contains("hypertension") ? "Yes" : "Unknown");
            fh.put("heartDisease", low.contains("no heart disease") ? "No" : (low.contains("heart disease") ? "Yes" : "Unknown"));
            result.put("familyHistory", fh);
        }

        // Special requirements & Belongings & Consents
        String specialReq = extractLineField(rawText, "Special\\s*Requirements");
        if (specialReq != null) {
            result.put("specialRequirements", Map.of("dietaryRequirements", specialReq, "fallRisk", false));
        }

        String belongingsSection = extractSectionBlock(rawText, "Patient Belongings:", "7\\.\\s*Patient\\s*Consents");
        if (belongingsSection != null && !belongingsSection.isBlank()) {
            result.put("belongingsText", belongingsSection.replaceAll("\\s*\\n\\s*[•\\-]?\\s*", "; ").replaceAll("^;\\s*", "").trim());
        }

        if (rawText.toLowerCase().contains("general admission")) {
            result.put("consentGeneralAdmission", true);
            result.put("consentMedicalTreatment", true);
        }
        if (rawText.toLowerCase().contains("surgical procedure consent")) {
            result.put("consentSurgery", true);
        }

        Matcher complaintMatcher = Pattern.compile("(?i)(?:chief\\s*complaint|complaint|reason)\\s*[:\\-]\\s*([^\\n]+)").matcher(rawText);
        if (complaintMatcher.find()) {
            result.put("admission", Map.of("chiefComplaint", complaintMatcher.group(1).trim()));
        }

        return result;
    }

    private void putIfPresent(Map<String, Object> map, String key, String val) {
        if (val != null && !val.isBlank()) {
            map.put(key, val.trim());
        }
    }

    private String extractLineField(String text, String labelRegex) {
        Pattern p = Pattern.compile("(?im)^\\s*[•\\-*]?\\s*" + labelRegex + "\\s*[:\\-]\\s*(.+)$");
        Matcher m = p.matcher(text);
        if (m.find()) {
            String val = m.group(1).trim();
            return val.isEmpty() ? null : val;
        }
        return null;
    }

    private String extractSectionBlock(String text, String startMarkerRegex, String endMarkerRegex) {
        Pattern p = Pattern.compile("(?is)" + startMarkerRegex + "\\s*(.*?)(?=" + endMarkerRegex + "|$)");
        Matcher m = p.matcher(text);
        if (m.find()) {
            return m.group(1).trim();
        }
        return null;
    }

    private Map<String, Object> extractContactBlock(String text, String startHeader, String endHeader) {
        String block = extractSectionBlock(text, startHeader + "\\s*:", endHeader);
        if (block == null || block.isBlank()) return Map.of();
        Map<String, Object> ec = new LinkedHashMap<>();
        putIfPresent(ec, "name", extractLineField(block, "Name"));
        putIfPresent(ec, "relationship", extractLineField(block, "Relationship"));
        putIfPresent(ec, "primaryPhone", extractLineField(block, "Primary\\s*Phone"));
        putIfPresent(ec, "email", extractLineField(block, "Email"));
        String authRep = extractLineField(block, "Authorized\\s*Representative");
        if (authRep != null) ec.put("isAuthorizedRepresentative", authRep.equalsIgnoreCase("Yes"));
        return ec;
    }

    private String normalizeDateToIso(String raw) {
        if (raw == null) return null;
        if (raw.matches("\\d{4}-\\d{2}-\\d{2}")) return raw;
        try {
            java.time.format.DateTimeFormatter fmt = java.time.format.DateTimeFormatter.ofPattern("d MMM yyyy", java.util.Locale.ENGLISH);
            return java.time.LocalDate.parse(raw.trim(), fmt).toString();
        } catch (Exception ignored) {
        }
        try {
            java.time.format.DateTimeFormatter fmt2 = java.time.format.DateTimeFormatter.ofPattern("d MMMM yyyy", java.util.Locale.ENGLISH);
            return java.time.LocalDate.parse(raw.trim(), fmt2).toString();
        } catch (Exception ignored) {
        }
        return null;
    }
}
