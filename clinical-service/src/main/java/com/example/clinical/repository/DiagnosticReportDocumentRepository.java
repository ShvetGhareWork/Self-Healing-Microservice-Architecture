package com.example.clinical.repository;

import com.example.clinical.domain.entity.DiagnosticReportDocument;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DiagnosticReportDocumentRepository extends ImmutableRepository<DiagnosticReportDocument, UUID> {

    Optional<DiagnosticReportDocument> findTopByOrderEntryIdOrderByUploadedAtDesc(UUID orderEntryId);

    List<DiagnosticReportDocument> findByOrderEntryIdInOrderByUploadedAtDesc(Collection<UUID> orderEntryIds);
}
