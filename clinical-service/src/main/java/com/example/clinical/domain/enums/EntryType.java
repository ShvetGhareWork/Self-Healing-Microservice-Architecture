package com.example.clinical.domain.enums;

import java.util.EnumSet;
import java.util.Set;

public enum EntryType {
    // Doctor Entry Types
    CONSULTATION(AuthorRole.DOCTOR),
    FINDINGS(AuthorRole.DOCTOR),
    DIAGNOSIS(AuthorRole.DOCTOR),
    DIFFERENTIAL(AuthorRole.DOCTOR),
    TREATMENT_PLAN(AuthorRole.DOCTOR),
    SOAP_NOTE(AuthorRole.DOCTOR),
    PRESCRIPTION(AuthorRole.DOCTOR),
    LAB_ORDER(AuthorRole.DOCTOR),
    IMAGING_ORDER(AuthorRole.DOCTOR),
    PROCEDURE_ORDER(AuthorRole.DOCTOR),
    REFERRAL(AuthorRole.DOCTOR),
    FOLLOW_UP(AuthorRole.DOCTOR),
    DISCHARGE(AuthorRole.DOCTOR),

    // Nurse Entry Types
    VITALS(AuthorRole.NURSE),
    MEDICATION_ADMINISTRATION(AuthorRole.NURSE),
    NURSING_NOTE(AuthorRole.NURSE),
    FLUID_IO(AuthorRole.NURSE),
    INCIDENT(AuthorRole.NURSE),
    HANDOVER(AuthorRole.NURSE),
    FLAG_FOR_DOCTOR(AuthorRole.NURSE);

    private final AuthorRole allowedRole;

    EntryType(AuthorRole allowedRole) {
        this.allowedRole = allowedRole;
    }

    public AuthorRole getAllowedRole() {
        return allowedRole;
    }

    public boolean isDoctorType() {
        return this.allowedRole == AuthorRole.DOCTOR;
    }

    public boolean isNurseType() {
        return this.allowedRole == AuthorRole.NURSE;
    }

    public static final Set<EntryType> DOCTOR_TYPES = EnumSet.of(
            CONSULTATION, FINDINGS, DIAGNOSIS, DIFFERENTIAL, TREATMENT_PLAN,
            SOAP_NOTE, PRESCRIPTION, LAB_ORDER, IMAGING_ORDER, PROCEDURE_ORDER,
            REFERRAL, FOLLOW_UP, DISCHARGE
    );

    public static final Set<EntryType> NURSE_TYPES = EnumSet.of(
            VITALS, MEDICATION_ADMINISTRATION, NURSING_NOTE, FLUID_IO,
            INCIDENT, HANDOVER, FLAG_FOR_DOCTOR
    );
}
