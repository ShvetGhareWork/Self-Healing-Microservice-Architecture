package com.example.clinical.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "clinical_encounter")
public class ClinicalEncounter {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "encounter_id", updatable = false, nullable = false)
    private UUID encounterId;

    @Column(name = "patient_service_id", updatable = false, nullable = false)
    private Long patientServiceId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "external_references", updatable = false, columnDefinition = "jsonb")
    private String externalReferences;

    @Column(name = "created_by_user_id", updatable = false, nullable = false)
    private Long createdByUserId;

    @Column(name = "created_by_staff_id", updatable = false, nullable = false, length = 64)
    private String createdByStaffId;

    @Column(name = "created_at", updatable = false, nullable = false)
    private Instant createdAt;

    protected ClinicalEncounter() {
        // Required by JPA
    }

    public ClinicalEncounter(Long patientServiceId,
                             String externalReferences,
                             Long createdByUserId,
                             String createdByStaffId,
                             Instant createdAt) {
        this(null, patientServiceId, externalReferences, createdByUserId, createdByStaffId, createdAt);
    }

    public ClinicalEncounter(UUID encounterId,
                             Long patientServiceId,
                             String externalReferences,
                             Long createdByUserId,
                             String createdByStaffId,
                             Instant createdAt) {
        this.encounterId = encounterId;
        this.patientServiceId = Objects.requireNonNull(patientServiceId, "patientServiceId must not be null");
        this.externalReferences = externalReferences;
        this.createdByUserId = Objects.requireNonNull(createdByUserId, "createdByUserId must not be null");
        this.createdByStaffId = Objects.requireNonNull(createdByStaffId, "createdByStaffId must not be null");
        this.createdAt = Objects.requireNonNull(createdAt, "createdAt must not be null");
    }

    public UUID getEncounterId() {
        return encounterId;
    }

    public Long getPatientServiceId() {
        return patientServiceId;
    }

    public String getExternalReferences() {
        return externalReferences;
    }

    public Long getCreatedByUserId() {
        return createdByUserId;
    }

    public String getCreatedByStaffId() {
        return createdByStaffId;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        ClinicalEncounter that = (ClinicalEncounter) o;
        return Objects.equals(encounterId, that.encounterId);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(encounterId);
    }
}
