package com.example.patient.dto;

import java.time.LocalDate;
import java.util.Map;

public record PatientFullProfileDto(
        Long id,
        String uhid,
        String firstName,
        String middleName,
        String lastName,
        String previousName,
        String email,
        String gender,
        String sexAssignedAtBirth,
        LocalDate birthDate,
        String bloodGroupType,
        String maritalStatus,
        String nationality,
        String religion,
        String preferredLanguage,
        String occupation,
        String employerName,
        String photoUrl,
        String idType,
        String idNumber,
        Boolean idVerified,
        String primaryMobile,
        String alternateMobile,
        String communicationPreference,
        Boolean isUnidentified,
        Map<String, Object> profileDetails
) {
}
