package com.example.clinical.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "prescription_item")
public class PrescriptionItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "prescription_item_id", updatable = false, nullable = false)
    private UUID prescriptionItemId;

    @Column(name = "prescription_entry_id", updatable = false, nullable = false)
    private UUID prescriptionEntryId;

    @Column(name = "item_number", updatable = false, nullable = false)
    private Integer itemNumber;

    @Column(name = "medication_display", updatable = false, nullable = false, columnDefinition = "text")
    private String medicationDisplay;

    @Column(name = "catalog_code", updatable = false, length = 128)
    private String catalogCode;

    @Column(name = "dose_value", updatable = false, nullable = false)
    private BigDecimal doseValue;

    @Column(name = "dose_unit", updatable = false, nullable = false, length = 32)
    private String doseUnit;

    @Column(name = "route", updatable = false, nullable = false, length = 64)
    private String route;

    @Column(name = "frequency", updatable = false, nullable = false, length = 128)
    private String frequency;

    @Column(name = "duration", updatable = false, nullable = false, length = 64)
    private String duration;

    protected PrescriptionItem() {
        // Required by JPA
    }

    public PrescriptionItem(UUID prescriptionEntryId,
                            Integer itemNumber,
                            String medicationDisplay,
                            String catalogCode,
                            BigDecimal doseValue,
                            String doseUnit,
                            String route,
                            String frequency,
                            String duration) {
        this(null, prescriptionEntryId, itemNumber, medicationDisplay, catalogCode,
                doseValue, doseUnit, route, frequency, duration);
    }

    public PrescriptionItem(UUID prescriptionItemId,
                            UUID prescriptionEntryId,
                            Integer itemNumber,
                            String medicationDisplay,
                            String catalogCode,
                            BigDecimal doseValue,
                            String doseUnit,
                            String route,
                            String frequency,
                            String duration) {
        this.prescriptionItemId = prescriptionItemId;
        this.prescriptionEntryId = Objects.requireNonNull(prescriptionEntryId, "prescriptionEntryId must not be null");
        this.itemNumber = Objects.requireNonNull(itemNumber, "itemNumber must not be null");
        this.medicationDisplay = Objects.requireNonNull(medicationDisplay, "medicationDisplay must not be null");
        this.catalogCode = catalogCode;
        this.doseValue = Objects.requireNonNull(doseValue, "doseValue must not be null");
        this.doseUnit = Objects.requireNonNull(doseUnit, "doseUnit must not be null");
        this.route = Objects.requireNonNull(route, "route must not be null");
        this.frequency = Objects.requireNonNull(frequency, "frequency must not be null");
        this.duration = Objects.requireNonNull(duration, "duration must not be null");
    }

    public UUID getPrescriptionItemId() {
        return prescriptionItemId;
    }

    public UUID getPrescriptionEntryId() {
        return prescriptionEntryId;
    }

    public Integer getItemNumber() {
        return itemNumber;
    }

    public String getMedicationDisplay() {
        return medicationDisplay;
    }

    public String getCatalogCode() {
        return catalogCode;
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

    public String getFrequency() {
        return frequency;
    }

    public String getDuration() {
        return duration;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        PrescriptionItem that = (PrescriptionItem) o;
        return Objects.equals(prescriptionItemId, that.prescriptionItemId);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(prescriptionItemId);
    }
}
