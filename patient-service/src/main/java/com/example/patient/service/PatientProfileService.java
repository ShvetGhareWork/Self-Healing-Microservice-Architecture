package com.example.patient.service;

import com.example.patient.dto.PatientFullProfileDto;
import com.example.patient.entity.Patient;
import com.example.patient.entity.PatientDocument;
import com.example.patient.entity.type.BloodGroupType;
import com.example.patient.repository.PatientDocumentRepository;
import com.example.patient.repository.PatientRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDate;
import java.time.Year;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class PatientProfileService {

    private final PatientRepository patientRepository;
    private final PatientDocumentRepository documentRepository;
    private final ObjectMapper objectMapper;

    public PatientProfileService(PatientRepository patientRepository,
                                 PatientDocumentRepository documentRepository,
                                 ObjectMapper objectMapper) {
        this.patientRepository = patientRepository;
        this.documentRepository = documentRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public PatientFullProfileDto getFullProfile(Long patientId) {
        Patient p = patientRepository.findById(patientId)
                .orElseThrow(() -> new EntityNotFoundException("Patient not found: " + patientId));
        return toDto(p);
    }

    @Transactional
    public PatientFullProfileDto updateFullProfile(Long patientId, PatientFullProfileDto dto) {
        Patient p = patientRepository.findById(patientId)
                .orElseThrow(() -> new EntityNotFoundException("Patient not found: " + patientId));

        if (p.getUhid() == null || p.getUhid().isBlank()) {
            p.setUhid("UHID-" + Year.now().getValue() + "-" + String.format("%06d", p.getId()));
        }
        if (dto.firstName() != null && !dto.firstName().isBlank()) p.setFirstName(dto.firstName().trim());
        if (dto.middleName() != null) p.setMiddleName(dto.middleName());
        if (dto.lastName() != null) p.setLastName(dto.lastName());
        if (dto.previousName() != null) p.setPreviousName(dto.previousName());
        if (dto.gender() != null) p.setGender(dto.gender());
        if (dto.sexAssignedAtBirth() != null) p.setSexAssignedAtBirth(dto.sexAssignedAtBirth());
        if (dto.birthDate() != null) p.setBirthDate(dto.birthDate());
        if (dto.bloodGroupType() != null && !dto.bloodGroupType().isBlank()) {
            try {
                p.setBloodGroupType(BloodGroupType.valueOf(dto.bloodGroupType().trim().toUpperCase()));
            } catch (IllegalArgumentException ignored) {
            }
        }
        if (dto.maritalStatus() != null) p.setMaritalStatus(dto.maritalStatus());
        if (dto.nationality() != null) p.setNationality(dto.nationality());
        if (dto.religion() != null) p.setReligion(dto.religion());
        if (dto.preferredLanguage() != null) p.setPreferredLanguage(dto.preferredLanguage());
        if (dto.occupation() != null) p.setOccupation(dto.occupation());
        if (dto.employerName() != null) p.setEmployerName(dto.employerName());
        if (dto.photoUrl() != null) p.setPhotoUrl(dto.photoUrl());
        if (dto.idType() != null) p.setIdType(dto.idType());
        if (dto.idNumber() != null) p.setIdNumber(dto.idNumber());
        if (dto.idVerified() != null) p.setIdVerified(dto.idVerified());
        if (dto.primaryMobile() != null) p.setPrimaryMobile(dto.primaryMobile());
        if (dto.alternateMobile() != null) p.setAlternateMobile(dto.alternateMobile());
        if (dto.communicationPreference() != null) p.setCommunicationPreference(dto.communicationPreference());
        if (dto.isUnidentified() != null) p.setIsUnidentified(dto.isUnidentified());

        if (dto.profileDetails() != null) {
            try {
                p.setProfileJson(objectMapper.writeValueAsString(dto.profileDetails()));
            } catch (Exception ex) {
                throw new IllegalArgumentException("Invalid profileDetails JSON", ex);
            }
        }

        Patient saved = patientRepository.save(p);
        return toDto(saved);
    }

    @Transactional
    public Map<String, Object> uploadDocument(Long patientId,
                                              MultipartFile file,
                                              String documentCategory,
                                              String documentType,
                                              String documentNumber,
                                              LocalDate expiryDate,
                                              String verifiedByStaffId) throws IOException {
        if (!patientRepository.existsById(patientId)) {
            throw new EntityNotFoundException("Patient not found: " + patientId);
        }
        PatientDocument doc = new PatientDocument();
        doc.setPatientId(patientId);
        doc.setDocumentCategory(documentCategory != null ? documentCategory : "IDENTITY");
        doc.setDocumentType(documentType != null ? documentType : "OTHER");
        doc.setDocumentNumber(documentNumber);
        doc.setFileName(file.getOriginalFilename() != null ? file.getOriginalFilename() : "document");
        doc.setMimeType(file.getContentType() != null ? file.getContentType() : "application/octet-stream");
        doc.setFileSizeBytes(file.getSize());
        doc.setFileBytes(file.getBytes());
        doc.setExpiryDate(expiryDate);
        if (verifiedByStaffId != null && !verifiedByStaffId.isBlank()) {
            doc.setVerificationStatus("VERIFIED");
            doc.setVerifiedByStaffId(verifiedByStaffId);
        } else {
            doc.setVerificationStatus("PENDING");
        }
        PatientDocument saved = documentRepository.save(doc);
        return toDocumentSummary(saved);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listDocuments(Long patientId) {
        return documentRepository.findByPatientIdOrderByUploadedAtDesc(patientId)
                .stream()
                .map(this::toDocumentSummary)
                .toList();
    }

    @Transactional(readOnly = true)
    public PatientDocument getDocument(UUID docId) {
        return documentRepository.findById(docId)
                .orElseThrow(() -> new EntityNotFoundException("Document not found: " + docId));
    }

    private Map<String, Object> toDocumentSummary(PatientDocument d) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", d.getId());
        m.put("patientId", d.getPatientId());
        m.put("documentCategory", d.getDocumentCategory());
        m.put("documentType", d.getDocumentType());
        m.put("documentNumber", d.getDocumentNumber());
        m.put("fileName", d.getFileName());
        m.put("mimeType", d.getMimeType());
        m.put("fileSizeBytes", d.getFileSizeBytes());
        m.put("verificationStatus", d.getVerificationStatus());
        m.put("verifiedByStaffId", d.getVerifiedByStaffId());
        m.put("expiryDate", d.getExpiryDate());
        m.put("uploadedAt", d.getUploadedAt());
        return m;
    }

    private PatientFullProfileDto toDto(Patient p) {
        Map<String, Object> details = Map.of();
        if (p.getProfileJson() != null && !p.getProfileJson().isBlank()) {
            try {
                details = objectMapper.readValue(p.getProfileJson(), new TypeReference<>() {});
            } catch (Exception ignored) {
            }
        }
        String uhid = (p.getUhid() != null && !p.getUhid().isBlank())
                ? p.getUhid()
                : "UHID-" + Year.now().getValue() + "-" + String.format("%06d", p.getId());
        return new PatientFullProfileDto(
                p.getId(),
                uhid,
                p.getFirstName(),
                p.getMiddleName(),
                p.getLastName(),
                p.getPreviousName(),
                p.getEmail(),
                p.getGender(),
                p.getSexAssignedAtBirth(),
                p.getBirthDate(),
                p.getBloodGroupType() != null ? p.getBloodGroupType().name() : null,
                p.getMaritalStatus(),
                p.getNationality(),
                p.getReligion(),
                p.getPreferredLanguage(),
                p.getOccupation(),
                p.getEmployerName(),
                p.getPhotoUrl(),
                p.getIdType(),
                p.getIdNumber(),
                p.getIdVerified(),
                p.getPrimaryMobile(),
                p.getAlternateMobile(),
                p.getCommunicationPreference(),
                p.getIsUnidentified(),
                details
        );
    }
}
