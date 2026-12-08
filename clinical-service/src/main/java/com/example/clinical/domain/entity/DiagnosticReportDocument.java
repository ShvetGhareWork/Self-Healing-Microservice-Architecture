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
import java.util.UUID;

@Entity
@Table(name = "diagnostic_report_document")
public class DiagnosticReportDocument {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "document_id", updatable = false, nullable = false)
    private UUID documentId;

    @Column(name = "order_entry_id", updatable = false, nullable = false)
    private UUID orderEntryId;

    @Column(name = "encounter_id", updatable = false, nullable = false)
    private UUID encounterId;

    @Column(name = "file_name", updatable = false, nullable = false, length = 255)
    private String fileName;

    @Column(name = "content_type", updatable = false, nullable = false, length = 128)
    private String contentType;

    @Column(name = "file_size", updatable = false, nullable = false)
    private long fileSize;

    @JdbcTypeCode(SqlTypes.BINARY)
    @Column(name = "pdf_bytes", updatable = false, nullable = false, columnDefinition = "bytea")
    private byte[] pdfBytes;

    @Column(name = "uploaded_by_user_id", updatable = false, nullable = false)
    private Long uploadedByUserId;

    @Column(name = "uploaded_by_staff_id", updatable = false, nullable = false, length = 64)
    private String uploadedByStaffId;

    @Column(name = "uploaded_at", updatable = false, nullable = false)
    private Instant uploadedAt;

    protected DiagnosticReportDocument() {
    }

    public DiagnosticReportDocument(UUID orderEntryId,
                                    UUID encounterId,
                                    String fileName,
                                    String contentType,
                                    long fileSize,
                                    byte[] pdfBytes,
                                    Long uploadedByUserId,
                                    String uploadedByStaffId,
                                    Instant uploadedAt) {
        this.orderEntryId = orderEntryId;
        this.encounterId = encounterId;
        this.fileName = fileName;
        this.contentType = contentType;
        this.fileSize = fileSize;
        this.pdfBytes = pdfBytes;
        this.uploadedByUserId = uploadedByUserId;
        this.uploadedByStaffId = uploadedByStaffId;
        this.uploadedAt = uploadedAt;
    }

    public UUID getDocumentId() {
        return documentId;
    }

    public UUID getOrderEntryId() {
        return orderEntryId;
    }

    public UUID getEncounterId() {
        return encounterId;
    }

    public String getFileName() {
        return fileName;
    }

    public String getContentType() {
        return contentType;
    }

    public long getFileSize() {
        return fileSize;
    }

    public byte[] getPdfBytes() {
        return pdfBytes;
    }

    public Long getUploadedByUserId() {
        return uploadedByUserId;
    }

    public String getUploadedByStaffId() {
        return uploadedByStaffId;
    }

    public Instant getUploadedAt() {
        return uploadedAt;
    }
}
