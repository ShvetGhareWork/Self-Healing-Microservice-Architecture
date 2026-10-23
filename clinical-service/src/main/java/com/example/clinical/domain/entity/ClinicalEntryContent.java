package com.example.clinical.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "clinical_entry_content")
public class ClinicalEntryContent {

    @Id
    @Column(name = "entry_id", updatable = false, nullable = false)
    private UUID entryId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "content", updatable = false, nullable = false, columnDefinition = "jsonb")
    private String content;

    protected ClinicalEntryContent() {
        // Required by JPA
    }

    public ClinicalEntryContent(UUID entryId, String content) {
        this.entryId = Objects.requireNonNull(entryId, "entryId must not be null");
        this.content = Objects.requireNonNull(content, "content must not be null");
    }

    public UUID getEntryId() {
        return entryId;
    }

    public String getContent() {
        return content;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        ClinicalEntryContent that = (ClinicalEntryContent) o;
        return Objects.equals(entryId, that.entryId);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(entryId);
    }
}
