package com.example.clinical.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "pharmacy_dispensation")
public class PharmacyDispensation {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "dispensation_id", updatable = false, nullable = false)
    private UUID dispensationId;

    @Column(name = "prescription_item_id", nullable = false, unique = true)
    private UUID prescriptionItemId;

    @Column(name = "prescription_entry_id", nullable = false)
    private UUID prescriptionEntryId;

    @Column(name = "encounter_id", nullable = false)
    private UUID encounterId;

    @Column(name = "medicine_catalog_id")
    private Long medicineCatalogId;

    @Column(name = "quantity_dispensed", nullable = false)
    private Integer quantityDispensed;

    @Column(name = "batch_number", length = 64)
    private String batchNumber;

    @Column(name = "status", nullable = false, length = 32)
    private String status;

    @Column(name = "dispensation_notes", columnDefinition = "text")
    private String dispensationNotes;

    @Column(name = "dispensed_by_user_id", nullable = false)
    private Long dispensedByUserId;

    @Column(name = "dispensed_by_staff_id", nullable = false, length = 64)
    private String dispensedByStaffId;

    @Column(name = "dispensed_at", nullable = false)
    private Instant dispensedAt;

    protected PharmacyDispensation() {
    }

    public PharmacyDispensation(UUID prescriptionItemId,
                                UUID prescriptionEntryId,
                                UUID encounterId,
                                Long medicineCatalogId,
                                Integer quantityDispensed,
                                String batchNumber,
                                String status,
                                String dispensationNotes,
                                Long dispensedByUserId,
                                String dispensedByStaffId,
                                Instant dispensedAt) {
        this.prescriptionItemId = prescriptionItemId;
        this.prescriptionEntryId = prescriptionEntryId;
        this.encounterId = encounterId;
        this.medicineCatalogId = medicineCatalogId;
        this.quantityDispensed = quantityDispensed;
        this.batchNumber = batchNumber;
        this.status = status;
        this.dispensationNotes = dispensationNotes;
        this.dispensedByUserId = dispensedByUserId;
        this.dispensedByStaffId = dispensedByStaffId;
        this.dispensedAt = dispensedAt;
    }

    public UUID getDispensationId() { return dispensationId; }
    public UUID getPrescriptionItemId() { return prescriptionItemId; }
    public UUID getPrescriptionEntryId() { return prescriptionEntryId; }
    public UUID getEncounterId() { return encounterId; }
    public Long getMedicineCatalogId() { return medicineCatalogId; }
    public Integer getQuantityDispensed() { return quantityDispensed; }
    public String getBatchNumber() { return batchNumber; }
    public String getStatus() { return status; }
    public String getDispensationNotes() { return dispensationNotes; }
    public Long getDispensedByUserId() { return dispensedByUserId; }
    public String getDispensedByStaffId() { return dispensedByStaffId; }
    public Instant getDispensedAt() { return dispensedAt; }
}
