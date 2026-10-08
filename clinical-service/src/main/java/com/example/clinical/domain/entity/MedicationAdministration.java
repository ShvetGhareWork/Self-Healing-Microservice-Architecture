package com.example.clinical.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "medication_administration")
public class MedicationAdministration {

    @Id
    @Column(name = "entry_id", updatable = false, nullable = false)
    private UUID entryId;

    @Column(name = "prescription_item_id", updatable = false)
    private UUID prescriptionItemId;

    @Column(name = "medication_display", updatable = false, nullable = false, columnDefinition = "text")
    private String medicationDisplay;

    @Column(name = "dose_value", updatable = false, nullable = false)
    private BigDecimal doseValue;

    @Column(name = "dose_unit", updatable = false, nullable = false, length = 32)
    private String doseUnit;

    @Column(name = "route", updatable = false, nullable = false, length = 64)
    private String route;

    @Column(name = "administered_at", updatable = false, nullable = false)
    private Instant administeredAt;

    protected MedicationAdministration() {
        // Required by JPA
    }

    public MedicationAdministration(UUID entryId,
                                    UUID prescriptionItemId,
                                    String medicationDisplay,
                                    BigDecimal doseValue,
                                    String doseUnit,
                                    String route,
                                    Instant administeredAt) {
        this.entryId = Objects.requireNonNull(entryId, "entryId must not be null");
        this.prescriptionItemId = prescriptionItemId;
        this.medicationDisplay = Objects.requireNonNull(medicationDisplay, "medicationDisplay must not be null");
        this.doseValue = Objects.requireNonNull(doseValue, "doseValue must not be null");
        this.doseUnit = Objects.requireNonNull(doseUnit, "doseUnit must not be null");
        this.route = Objects.requireNonNull(route, "route must not be null");
        this.administeredAt = Objects.requireNonNull(administeredAt, "administeredAt must not be null");
    }

    public UUID getEntryId() {
        return entryId;
    }

    public UUID getPrescriptionItemId() {
        return prescriptionItemId;
    }

    public String getMedicationDisplay() {
        return medicationDisplay;
    }

    public BigDecimal getDoseValue() {
        return doseValue;
    }

    public String getDoseUnit() {
        return doseUnit;
    }

    public String getRoute() {
        return route;
    }

    public Instant getAdministeredAt() {
        return administeredAt;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        MedicationAdministration that = (MedicationAdministration) o;
        return Objects.equals(entryId, that.entryId);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(entryId);
    }
}
