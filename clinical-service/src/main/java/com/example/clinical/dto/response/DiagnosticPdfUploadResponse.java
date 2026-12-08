package com.example.clinical.dto.response;

import java.util.List;
import java.util.UUID;

public record DiagnosticPdfUploadResponse(
        UUID documentId,
        UUID orderEntryId,
        String fileName,
        long fileSize,
        String extractionSource,
        String clinicalSummary,
        String impression,
        List<ExtractedAnalyteDto> analytes
) {
    public record ExtractedAnalyteDto(
            String parameter,
            String value,
            String unit,
            String referenceRange,
            String flag
    ) {
    }
}
