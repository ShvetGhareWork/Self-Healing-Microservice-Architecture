package com.example.clinical.repository;

import com.example.clinical.domain.entity.ClinicalEntryContent;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface ClinicalEntryContentRepository extends ImmutableRepository<ClinicalEntryContent, UUID> {
    List<ClinicalEntryContent> findByEntryIdIn(Collection<UUID> entryIds);
}
