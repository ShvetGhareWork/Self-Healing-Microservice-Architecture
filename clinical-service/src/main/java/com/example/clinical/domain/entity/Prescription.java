package com.example.clinical.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "prescription")
public class Prescription {

    @Id
    @Column(name = "entry_id", updatable = false, nullable = false)
    private UUID entryId;

    protected Prescription() {
        // Required by JPA
    }

    public Prescription(UUID entryId) {
        this.entryId = Objects.requireNonNull(entryId, "entryId must not be null");
    }

    public UUID getEntryId() {
        return entryId;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        Prescription that = (Prescription) o;
        return Objects.equals(entryId, that.entryId);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(entryId);
    }
}
