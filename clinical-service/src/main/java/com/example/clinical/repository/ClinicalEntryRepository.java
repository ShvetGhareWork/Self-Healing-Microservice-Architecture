package com.example.clinical.repository;

import com.example.clinical.domain.entity.ClinicalEntry;
import com.example.clinical.domain.enums.EntryType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClinicalEntryRepository extends ImmutableRepository<ClinicalEntry, UUID> {

    Page<ClinicalEntry> findByEncounterId(UUID encounterId, Pageable pageable);

    List<ClinicalEntry> findByEncounterIdOrderByRecordedAtAscEntryIdAsc(UUID encounterId);

    List<ClinicalEntry> findByEncounterIdAndEntryTypeOrderByRecordedAtAscEntryIdAsc(UUID encounterId, EntryType entryType);

    List<ClinicalEntry> findByEntryTypeInOrderByRecordedAtDesc(Collection<EntryType> entryTypes);

    List<ClinicalEntry> findByAuthorUserIdOrderByRecordedAtDesc(Long authorUserId);

    List<ClinicalEntry> findByCorrectionRootEntryIdOrderByRecordedAtAscEntryIdAsc(UUID correctionRootEntryId);

    Optional<ClinicalEntry> findBySupersedesEntryId(UUID supersedesEntryId);

    boolean existsBySupersedesEntryId(UUID supersedesEntryId);
}
