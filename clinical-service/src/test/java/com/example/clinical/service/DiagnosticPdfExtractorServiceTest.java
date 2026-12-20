package com.example.clinical.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class DiagnosticPdfExtractorServiceTest {

    private final DiagnosticPdfExtractorService extractor =
            new DiagnosticPdfExtractorService(new ObjectMapper(), "", "llama-3.1-8b-instant");

    private byte[] createPdfWithLines(String... lines) throws Exception {
        try (PDDocument doc = new PDDocument();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 10);
                cs.setLeading(14f);
                cs.newLineAtOffset(40, 720);
                for (String line : lines) {
                    cs.showText(line);
                    cs.newLine();
                }
                cs.endText();
            }
            doc.save(out);
            return out.toByteArray();
        }
    }

    @Test
    @DisplayName("Fallback parser extracts pipe-delimited analytes, summary, and impression")
    void extractsPipeRowsAndSummary() throws Exception {
        byte[] pdf = createPdfWithLines(
                "MEDICORE DIAGNOSTIC LABORATORY",
                "PARAMETER | VALUE | UNIT | REFERENCE RANGE | FLAG",
                "WBC Count | 15.4 | x10^3/uL | 4.5 - 11.0 | HIGH",
                "Hemoglobin | 6.4 | g/dL | 12.0 - 17.5 | CRITICAL",
                "Platelets | 240 | x10^3/uL | 150 - 450 | NORMAL",
                "CLINICAL SUMMARY:",
                "Critical anemia with mild leukocytosis.",
                "IMPRESSION:",
                "Severe anemia requiring urgent transfusion review."
        );

        DiagnosticPdfExtractorService.ExtractionResult result =
                extractor.extractFromPdf(pdf, "Complete Blood Count");

        assertEquals("PDF_PARSER_FALLBACK", result.extractionSource());
        assertEquals(3, result.analytes().size());
        assertEquals("WBC Count", result.analytes().get(0).parameter());
        assertEquals("HIGH", result.analytes().get(0).flag());
        assertEquals("Hemoglobin", result.analytes().get(1).parameter());
        assertEquals("6.4", result.analytes().get(1).value());
        assertEquals("CRITICAL", result.analytes().get(1).flag());
        assertTrue(result.clinicalSummary().contains("Critical anemia"));
        assertTrue(result.impression().contains("Severe anemia"));
    }

    @Test
    @DisplayName("Parses generated sample-reports CBC_Severe_Anemia_Critical.pdf when present")
    void parsesSampleReportPdf() throws Exception {
        Path samplePath = Path.of("..", "sample-reports", "CBC_Severe_Anemia_Critical.pdf");
        if (!Files.exists(samplePath)) {
            return;
        }
        byte[] bytes = Files.readAllBytes(samplePath);
        DiagnosticPdfExtractorService.ExtractionResult result =
                extractor.extractFromPdf(bytes, "CBC");

        assertFalse(result.analytes().isEmpty());
        assertTrue(result.analytes().stream().anyMatch(a -> "CRITICAL".equals(a.flag())));
    }

    @Test
    @DisplayName("Invalid PDF bytes throw IllegalArgumentException")
    void invalidPdfThrows() {
        assertThrows(
                IllegalArgumentException.class,
                () -> extractor.extractFromPdf("not-a-pdf".getBytes(), "CBC")
        );
    }
}
