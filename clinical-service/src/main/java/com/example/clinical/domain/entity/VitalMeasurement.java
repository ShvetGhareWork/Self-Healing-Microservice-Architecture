package com.example.clinical.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "vital_measurement")
public class VitalMeasurement {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "measurement_id", updatable = false, nullable = false)
    private UUID measurementId;

    @Column(name = "entry_id", updatable = false, nullable = false)
    private UUID entryId;

    @Column(name = "measurement_type", updatable = false, nullable = false, length = 40)
    private String measurementType;

    @Column(name = "numeric_value", updatable = false, nullable = false)
    private BigDecimal numericValue;

    @Column(name = "unit", updatable = false, nullable = false, length = 32)
    private String unit;

    @Column(name = "observed_at", updatable = false, nullable = false)
    private Instant observedAt;

    protected VitalMeasurement() {
        // Required by JPA
    }

    public VitalMeasurement(UUID entryId,
                            String measurementType,
                            BigDecimal numericValue,
                            String unit,
                            Instant observedAt) {
        this(null, entryId, measurementType, numericValue, unit, observedAt);
    }

    public VitalMeasurement(UUID measurementId,
                            UUID entryId,
                            String measurementType,
                            BigDecimal numericValue,
                            String unit,
                            Instant observedAt) {
        this.measurementId = measurementId;
        this.entryId = Objects.requireNonNull(entryId, "entryId must not be null");
        this.measurementType = Objects.requireNonNull(measurementType, "measurementType must not be null");
        this.numericValue = Objects.requireNonNull(numericValue, "numericValue must not be null");
        this.unit = Objects.requireNonNull(unit, "unit must not be null");
        this.observedAt = Objects.requireNonNull(observedAt, "observedAt must not be null");
    }

    public UUID getMeasurementId() {
        return measurementId;
    }

    public UUID getEntryId() {
        return entryId;
    }

    public String getMeasurementType() {
        return measurementType;
    }

    public BigDecimal getNumericValue() {
        return numericValue;
    }

    public String getUnit() {
        return unit;
    }

    public Instant getObservedAt() {
        return observedAt;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        VitalMeasurement that = (VitalMeasurement) o;
        return Objects.equals(measurementId, that.measurementId);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(measurementId);
    }
}
