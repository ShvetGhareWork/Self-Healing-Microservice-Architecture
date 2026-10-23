package com.example.clinical.domain.entity;

import com.example.clinical.domain.enums.AuthorRole;
import com.example.clinical.domain.enums.EntryType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "clinical_entry")
public class ClinicalEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "entry_id", updatable = false, nullable = false)
    private UUID entryId;

    @Column(name = "encounter_id", updatable = false, nullable = false)
    private UUID encounterId;

    @Enumerated(EnumType.STRING)
    @Column(name = "entry_type", updatable = false, nullable = false, length = 40)
    private EntryType entryType;

    @Column(name = "author_user_id", updatable = false, nullable = false)
    private Long authorUserId;

    @Column(name = "author_staff_id", updatable = false, nullable = false, length = 64)
    private String authorStaffId;

    @Enumerated(EnumType.STRING)
    @Column(name = "author_role", updatable = false, nullable = false, length = 16)
    private AuthorRole authorRole;

    @Column(name = "recorded_at", updatable = false, nullable = false)
    private Instant recordedAt;

    @Column(name = "attested_at", updatable = false)
    private Instant attestedAt;

    @Column(name = "correction_root_entry_id", updatable = false)
    private UUID correctionRootEntryId;

    @Column(name = "supersedes_entry_id", updatable = false)
    private UUID supersedesEntryId;

    @Column(name = "correction_reason", updatable = false)
    private String correctionReason;

    protected ClinicalEntry() {
        // Required by JPA
    }

    public ClinicalEntry(UUID encounterId,
                         EntryType entryType,
                         Long authorUserId,
                         String authorStaffId,
                         AuthorRole authorRole,
                         Instant recordedAt,
                         Instant attestedAt,
                         UUID correctionRootEntryId,
                         UUID supersedesEntryId,
                         String correctionReason) {
        this(null, encounterId, entryType, authorUserId, authorStaffId, authorRole,
                recordedAt, attestedAt, correctionRootEntryId, supersedesEntryId, correctionReason);
    }

    public ClinicalEntry(UUID entryId,
                         UUID encounterId,
                         EntryType entryType,
                         Long authorUserId,
                         String authorStaffId,
                         AuthorRole authorRole,
                         Instant recordedAt,
                         Instant attestedAt,
                         UUID correctionRootEntryId,
                         UUID supersedesEntryId,
                         String correctionReason) {
        this.entryId = entryId;
        this.encounterId = Objects.requireNonNull(encounterId, "encounterId must not be null");
        this.entryType = Objects.requireNonNull(entryType, "entryType must not be null");
        this.authorUserId = Objects.requireNonNull(authorUserId, "authorUserId must not be null");
        this.authorStaffId = Objects.requireNonNull(authorStaffId, "authorStaffId must not be null");
        this.authorRole = Objects.requireNonNull(authorRole, "authorRole must not be null");
        this.recordedAt = Objects.requireNonNull(recordedAt, "recordedAt must not be null");
        this.attestedAt = attestedAt;
        this.correctionRootEntryId = correctionRootEntryId;
        this.supersedesEntryId = supersedesEntryId;
        this.correctionReason = correctionReason;
    }

    public UUID getEntryId() {
        return entryId;
    }

    public UUID getEncounterId() {
        return encounterId;
    }

    public EntryType getEntryType() {
        return entryType;
    }

    public Long getAuthorUserId() {
        return authorUserId;
    }

    public String getAuthorStaffId() {
        return authorStaffId;
    }

    public AuthorRole getAuthorRole() {
        return authorRole;
    }

    public Instant getRecordedAt() {
        return recordedAt;
    }

    public Instant getAttestedAt() {
        return attestedAt;
    }

    public UUID getCorrectionRootEntryId() {
        return correctionRootEntryId;
    }

    public UUID getSupersedesEntryId() {
        return supersedesEntryId;
    }

    public String getCorrectionReason() {
        return correctionReason;
    }

    public boolean isCorrection() {
        return correctionRootEntryId != null;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        ClinicalEntry that = (ClinicalEntry) o;
        return Objects.equals(entryId, that.entryId);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(entryId);
    }
}
