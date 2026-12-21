package com.example.patient.controllers;

import com.example.patient.dto.PatientFullProfileDto;
import com.example.patient.entity.PatientDocument;
import com.example.patient.service.PatientAiIntakeService;
import com.example.patient.service.PatientProfileService;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/patients")
public class PatientProfileController {

    private final PatientProfileService profileService;
    private final PatientAiIntakeService aiIntakeService;

    public PatientProfileController(PatientProfileService profileService,
                                    PatientAiIntakeService aiIntakeService) {
        this.profileService = profileService;
        this.aiIntakeService = aiIntakeService;
    }

    @GetMapping("/{id}/full-profile")
    public ResponseEntity<PatientFullProfileDto> getFullProfile(@PathVariable("id") Long id) {
        return ResponseEntity.ok(profileService.getFullProfile(id));
    }

    @PutMapping("/{id}/full-profile")
    public ResponseEntity<PatientFullProfileDto> updateFullProfile(
            @PathVariable("id") Long id,
            @RequestBody PatientFullProfileDto dto) {
        return ResponseEntity.ok(profileService.updateFullProfile(id, dto));
    }

    @PostMapping("/ai-extract/text")
    public ResponseEntity<Map<String, Object>> extractFromText(@RequestBody Map<String, String> body) {
        String rawText = body != null ? body.get("rawText") : null;
        return ResponseEntity.ok(aiIntakeService.extractFromText(rawText));
    }

    @PostMapping(value = "/ai-extract/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> extractFromImage(@RequestParam("image") MultipartFile image)
            throws IOException {
        return ResponseEntity.ok(aiIntakeService.extractFromImage(image));
    }

    @PostMapping(value = "/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> uploadDocument(
            @PathVariable("id") Long id,
            @RequestParam("file") MultipartFile file,
            @RequestParam(name = "documentCategory", defaultValue = "IDENTITY") String documentCategory,
            @RequestParam(name = "documentType", defaultValue = "OTHER") String documentType,
            @RequestParam(name = "documentNumber", required = false) String documentNumber,
            @RequestParam(name = "expiryDate", required = false) LocalDate expiryDate,
            @RequestParam(name = "verifiedByStaffId", required = false) String verifiedByStaffId) throws IOException {
        return ResponseEntity.status(HttpStatus.CREATED).body(
                profileService.uploadDocument(
                        id, file, documentCategory, documentType, documentNumber, expiryDate, verifiedByStaffId));
    }

    @GetMapping("/{id}/documents")
    public ResponseEntity<List<Map<String, Object>>> listDocuments(@PathVariable("id") Long id) {
        return ResponseEntity.ok(profileService.listDocuments(id));
    }

    @GetMapping("/documents/{docId}")
    public ResponseEntity<byte[]> downloadDocument(@PathVariable("docId") UUID docId) {
        PatientDocument doc = profileService.getDocument(docId);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType(doc.getMimeType()));
        headers.setContentDisposition(ContentDisposition.inline().filename(doc.getFileName()).build());
        return ResponseEntity.ok().headers(headers).body(doc.getFileBytes());
    }
}
