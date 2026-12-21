package com.example.patient.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class PatientAiIntakeServiceTest {

    private final PatientAiIntakeService intakeService =
            new PatientAiIntakeService(new ObjectMapper(), "", "llama-3.1-8b-instant", "meta-llama/llama-4-scout-17b-16e-instruct");

    @Test
    void extractFromTextParsesDemographicsVitalsAndAllergiesViaFallback() {
        String sample = """
                Patient Name: Aarav Ramesh Kulkarni
                DOB: 1994-07-15
                Gender: Male
                Blood Group: B+
                Phone: 9876543210
                Email: aarav.k@example.com
                BP: 142/88 HR: 92 SpO2: 96%
                Allergies: Penicillin
                Chief Complaint: Chest discomfort and shortness of breath
                """;

        Map<String, Object> extracted = intakeService.extractFromText(sample);

        assertThat(extracted.get("firstName")).isEqualTo("Aarav");
        assertThat(extracted.get("middleName")).isEqualTo("Ramesh");
        assertThat(extracted.get("lastName")).isEqualTo("Kulkarni");
        assertThat(extracted.get("birthDate")).isEqualTo("1994-07-15");
        assertThat(extracted.get("gender")).isEqualTo("Male");
        assertThat(extracted.get("bloodGroup")).isEqualTo("B_POSITIVE");
        assertThat(extracted.get("primaryMobile")).isEqualTo("9876543210");
        assertThat(extracted.get("email")).isEqualTo("aarav.k@example.com");
        assertThat(extracted.get("allergyStatus")).isEqualTo("HAS_ALLERGIES");
        assertThat(extracted.get("_extractionSource")).isEqualTo("HEURISTIC_FALLBACK");
    }

    @Test
    void extractFromImageHandlesMissingApiKeyGracefully() throws Exception {
        MockMultipartFile image = new MockMultipartFile(
                "image", "rx-scan.png", "image/png", new byte[]{1, 2, 3, 4}
        );

        Map<String, Object> result = intakeService.extractFromImage(image);
        assertThat(result.get("_extractionSource")).isEqualTo("IMAGE_RECEIVED_NO_GROQ_KEY");
        assertThat(result.get("_fileName")).isEqualTo("rx-scan.png");
    }
}
