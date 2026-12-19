package com.example.clinical.controller;

import com.example.clinical.domain.entity.DiagnosticReportDocument;
import com.example.clinical.dto.response.DiagnosticPdfUploadResponse;
import com.example.clinical.dto.response.DiagnosticWorklistItemResponse;
import com.example.clinical.security.SecurityUtils;
import com.example.clinical.service.LabDiagnosticsService;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/clinical/v1/diagnostics")
public class LabDiagnosticsController {

    private final LabDiagnosticsService labDiagnosticsService;

    public LabDiagnosticsController(LabDiagnosticsService labDiagnosticsService) {
        this.labDiagnosticsService = labDiagnosticsService;
    }

    @GetMapping("/worklist")
    public ResponseEntity<List<DiagnosticWorklistItemResponse>> getWorklist(
            @RequestParam(name = "orderKind", required = false) String orderKind,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "priority", required = false) String priority) {

        SecurityUtils.getAuthenticatedClinicalRole();
        return ResponseEntity.ok(labDiagnosticsService.getDiagnosticWorklist(orderKind, status, priority));
    }

    @PostMapping(value = "/orders/{orderEntryId}/document", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DiagnosticPdfUploadResponse> uploadOrderDocument(
            @PathVariable("orderEntryId") UUID orderEntryId,
            @RequestParam("file") MultipartFile file) {

        SecurityUtils.getAuthenticatedClinicalRole();
        return ResponseEntity.ok(labDiagnosticsService.uploadAndExtractDocument(orderEntryId, file));
    }

    @GetMapping("/documents/{documentId}")
    public ResponseEntity<byte[]> streamDocument(@PathVariable("documentId") UUID documentId) {
        SecurityUtils.requirePatientOrClinicalAccess();
        DiagnosticReportDocument doc = labDiagnosticsService.getDocument(documentId);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(ContentDisposition.inline().filename(doc.getFileName()).build());
        return ResponseEntity.ok().headers(headers).body(doc.getPdfBytes());
    }
}
