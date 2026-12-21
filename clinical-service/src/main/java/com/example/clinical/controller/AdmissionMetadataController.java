package com.example.clinical.controller;

import com.example.clinical.domain.entity.AdmissionMetadata;
import com.example.clinical.exception.ResourceNotFoundException;
import com.example.clinical.repository.AdmissionMetadataRepository;
import com.example.clinical.repository.ClinicalEncounterRepository;
import com.example.clinical.security.SecurityUtils;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.time.Year;
import java.util.UUID;

@RestController
@RequestMapping("/clinical/v1/encounters/{encounterId}/admission-metadata")
public class AdmissionMetadataController {

    private final AdmissionMetadataRepository metadataRepository;
    private final ClinicalEncounterRepository encounterRepository;

    public AdmissionMetadataController(AdmissionMetadataRepository metadataRepository,
                                       ClinicalEncounterRepository encounterRepository) {
        this.metadataRepository = metadataRepository;
        this.encounterRepository = encounterRepository;
    }

    @GetMapping
    public ResponseEntity<AdmissionMetadata> getAdmissionMetadata(@PathVariable("encounterId") UUID encounterId) {
        SecurityUtils.getValidatedClinicalRole();
        AdmissionMetadata metadata = metadataRepository.findByEncounterId(encounterId)
                .orElseThrow(() -> new ResourceNotFoundException("Admission metadata not found for encounter: " + encounterId));
        return ResponseEntity.ok(metadata);
    }

    @PutMapping
    public ResponseEntity<AdmissionMetadata> upsertAdmissionMetadata(
            @PathVariable("encounterId") UUID encounterId,
            @RequestBody AdmissionMetadata payload) {
        SecurityUtils.getValidatedClinicalRole();
        if (!encounterRepository.existsById(encounterId)) {
            throw new ResourceNotFoundException("Encounter not found: " + encounterId);
        }

        AdmissionMetadata target = metadataRepository.findByEncounterId(encounterId).orElseGet(() -> {
            AdmissionMetadata fresh = new AdmissionMetadata();
            fresh.setEncounterId(encounterId);
            fresh.setAdmissionNumber("ADM-" + Year.now().getValue() + "-" + (System.currentTimeMillis() % 1_000_000));
            fresh.setAdmissionDateTime(Instant.now());
            return fresh;
        });

        if (payload.getAdmissionType() != null) target.setAdmissionType(payload.getAdmissionType());
        if (payload.getAdmissionCategory() != null) target.setAdmissionCategory(payload.getAdmissionCategory());
        if (payload.getAdmissionSource() != null) target.setAdmissionSource(payload.getAdmissionSource());
        if (payload.getReferringHospital() != null) target.setReferringHospital(payload.getReferringHospital());
        if (payload.getReferringDoctor() != null) target.setReferringDoctor(payload.getReferringDoctor());
        if (payload.getAttendingDoctorStaffId() != null) target.setAttendingDoctorStaffId(payload.getAttendingDoctorStaffId());
        if (payload.getConsultingDoctorStaffId() != null) target.setConsultingDoctorStaffId(payload.getConsultingDoctorStaffId());
        if (payload.getDepartment() != null) target.setDepartment(payload.getDepartment());
        if (payload.getSpeciality() != null) target.setSpeciality(payload.getSpeciality());
        if (payload.getNursingStation() != null) target.setNursingStation(payload.getNursingStation());
        if (payload.getWard() != null) target.setWard(payload.getWard());
        if (payload.getRoomNumber() != null) target.setRoomNumber(payload.getRoomNumber());
        if (payload.getBedNumber() != null) target.setBedNumber(payload.getBedNumber());
        if (payload.getBedCategory() != null) target.setBedCategory(payload.getBedCategory());
        if (payload.getExpectedLosDays() != null) target.setExpectedLosDays(payload.getExpectedLosDays());
        if (payload.getIsolationRequirement() != null) target.setIsolationRequirement(payload.getIsolationRequirement());
        if (payload.getSpecialCareRequirement() != null) target.setSpecialCareRequirement(payload.getSpecialCareRequirement());
        if (payload.getAdmissionReason() != null) target.setAdmissionReason(payload.getAdmissionReason());
        if (payload.getChiefComplaint() != null) target.setChiefComplaint(payload.getChiefComplaint());
        if (payload.getSymptomsDuration() != null) target.setSymptomsDuration(payload.getSymptomsDuration());
        if (payload.getProvisionalDiagnosis() != null) target.setProvisionalDiagnosis(payload.getProvisionalDiagnosis());
        if (payload.getFinalDiagnosis() != null) target.setFinalDiagnosis(payload.getFinalDiagnosis());
        if (payload.getPlannedProcedure() != null) target.setPlannedProcedure(payload.getPlannedProcedure());
        if (payload.getAdmissionStatus() != null) target.setAdmissionStatus(payload.getAdmissionStatus());
        if (payload.getChecklistStatus() != null) target.setChecklistStatus(payload.getChecklistStatus());
        if (payload.getRemarks() != null) target.setRemarks(payload.getRemarks());
        if (payload.getSpecialAdmissionJson() != null) target.setSpecialAdmissionJson(payload.getSpecialAdmissionJson());

        return ResponseEntity.ok(metadataRepository.save(target));
    }
}
