package com.example.clinical.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.Objects;

@Entity
@Table(name = "medicine_catalog")
public class MedicineCatalog {

    @Id
    @Column(name = "medicine_id", nullable = false)
    private Long medicineId;

    @Column(name = "name", nullable = false, columnDefinition = "text")
    private String name;

    @Column(name = "price")
    private BigDecimal price;

    @Column(name = "is_discontinued")
    private Boolean isDiscontinued;

    @Column(name = "manufacturer_name", columnDefinition = "text")
    private String manufacturerName;

    @Column(name = "type", length = 64)
    private String type;

    @Column(name = "pack_size_label", columnDefinition = "text")
    private String packSizeLabel;

    @Column(name = "short_composition1", columnDefinition = "text")
    private String shortComposition1;

    @Column(name = "short_composition2", columnDefinition = "text")
    private String shortComposition2;

    @Column(name = "substitute0", columnDefinition = "text")
    private String substitute0;

    @Column(name = "substitute1", columnDefinition = "text")
    private String substitute1;

    @Column(name = "substitute2", columnDefinition = "text")
    private String substitute2;

    @Column(name = "substitute3", columnDefinition = "text")
    private String substitute3;

    @Column(name = "substitute4", columnDefinition = "text")
    private String substitute4;

    @Column(name = "side_effects", columnDefinition = "text")
    private String sideEffects;

    @Column(name = "use0", columnDefinition = "text")
    private String use0;

    @Column(name = "use1", columnDefinition = "text")
    private String use1;

    @Column(name = "use2", columnDefinition = "text")
    private String use2;

    @Column(name = "use3", columnDefinition = "text")
    private String use3;

    @Column(name = "use4", columnDefinition = "text")
    private String use4;

    @Column(name = "chemical_class", columnDefinition = "text")
    private String chemicalClass;

    @Column(name = "habit_forming")
    private Boolean habitForming;

    @Column(name = "therapeutic_class", columnDefinition = "text")
    private String therapeuticClass;

    @Column(name = "action_class", columnDefinition = "text")
    private String actionClass;

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    protected MedicineCatalog() {
        // JPA requirement
    }

    public MedicineCatalog(Long medicineId, String name, BigDecimal price, Boolean isDiscontinued,
                           String manufacturerName, String type, String packSizeLabel,
                           String shortComposition1, String shortComposition2,
                           String substitute0, String substitute1, String substitute2,
                           String substitute3, String substitute4, String sideEffects,
                           String use0, String use1, String use2, String use3, String use4,
                           String chemicalClass, Boolean habitForming,
                           String therapeuticClass, String actionClass) {
        this.medicineId = Objects.requireNonNull(medicineId, "medicineId must not be null");
        this.name = Objects.requireNonNull(name, "name must not be null");
        this.price = price;
        this.isDiscontinued = isDiscontinued != null ? isDiscontinued : Boolean.FALSE;
        this.manufacturerName = manufacturerName;
        this.type = type;
        this.packSizeLabel = packSizeLabel;
        this.shortComposition1 = shortComposition1;
        this.shortComposition2 = shortComposition2;
        this.substitute0 = substitute0;
        this.substitute1 = substitute1;
        this.substitute2 = substitute2;
        this.substitute3 = substitute3;
        this.substitute4 = substitute4;
        this.sideEffects = sideEffects;
        this.use0 = use0;
        this.use1 = use1;
        this.use2 = use2;
        this.use3 = use3;
        this.use4 = use4;
        this.chemicalClass = chemicalClass;
        this.habitForming = habitForming != null ? habitForming : Boolean.FALSE;
        this.therapeuticClass = therapeuticClass;
        this.actionClass = actionClass;
    }

    public Long getMedicineId() {
        return medicineId;
    }

    public String getName() {
        return name;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public Boolean getIsDiscontinued() {
        return isDiscontinued;
    }

    public String getManufacturerName() {
        return manufacturerName;
    }

    public String getType() {
        return type;
    }

    public String getPackSizeLabel() {
        return packSizeLabel;
    }

    public String getShortComposition1() {
        return shortComposition1;
    }

    public String getShortComposition2() {
        return shortComposition2;
    }

    public String getSubstitute0() {
        return substitute0;
    }

    public String getSubstitute1() {
        return substitute1;
    }

    public String getSubstitute2() {
        return substitute2;
    }

    public String getSubstitute3() {
        return substitute3;
    }

    public String getSubstitute4() {
        return substitute4;
    }

    public String getSideEffects() {
        return sideEffects;
    }

    public String getUse0() {
        return use0;
    }

    public String getUse1() {
        return use1;
    }

    public String getUse2() {
        return use2;
    }

    public String getUse3() {
        return use3;
    }

    public String getUse4() {
        return use4;
    }

    public String getChemicalClass() {
        return chemicalClass;
    }

    public Boolean getHabitForming() {
        return habitForming;
    }

    public String getTherapeuticClass() {
        return therapeuticClass;
    }

    public String getActionClass() {
        return actionClass;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        MedicineCatalog that = (MedicineCatalog) o;
        return Objects.equals(medicineId, that.medicineId);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(medicineId);
    }
}
