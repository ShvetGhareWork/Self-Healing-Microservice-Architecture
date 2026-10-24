package com.example.clinical.service;

import com.example.clinical.domain.entity.MedicineCatalog;
import com.example.clinical.dto.response.MedicineDetailDto;
import com.example.clinical.dto.response.MedicineSearchResultDto;
import com.example.clinical.exception.ResourceNotFoundException;
import com.example.clinical.repository.MedicineCatalogRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.stream.Stream;

@Service
@Transactional(readOnly = true)
public class MedicineCatalogService {

    private final MedicineCatalogRepository medicineCatalogRepository;

    public MedicineCatalogService(MedicineCatalogRepository medicineCatalogRepository) {
        this.medicineCatalogRepository = medicineCatalogRepository;
    }

    public List<MedicineSearchResultDto> searchMedicines(String query, int limit) {
        if (query == null || query.trim().length() < 2) {
            return Collections.emptyList();
        }

        int effectiveLimit = Math.clamp(limit, 1, 50);
        List<MedicineCatalog> matches = medicineCatalogRepository.searchMedicines(
                query.trim(),
                PageRequest.of(0, effectiveLimit)
        );

        return matches.stream()
                .map(this::toSearchResultDto)
                .toList();
    }

    public MedicineDetailDto getMedicineById(Long medicineId) {
        MedicineCatalog medicine = medicineCatalogRepository.findById(medicineId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Medicine with ID " + medicineId + " not found in medicine catalog"));

        return toDetailDto(medicine);
    }

    private MedicineSearchResultDto toSearchResultDto(MedicineCatalog m) {
        return new MedicineSearchResultDto(
                m.getMedicineId(),
                m.getName(),
                m.getPrice(),
                m.getIsDiscontinued(),
                m.getManufacturerName(),
                m.getType(),
                m.getPackSizeLabel(),
                m.getShortComposition1(),
                m.getShortComposition2(),
                m.getTherapeuticClass(),
                m.getActionClass(),
                m.getHabitForming()
        );
    }

    private MedicineDetailDto toDetailDto(MedicineCatalog m) {
        List<String> substitutes = Stream.of(
                        m.getSubstitute0(), m.getSubstitute1(), m.getSubstitute2(),
                        m.getSubstitute3(), m.getSubstitute4())
                .filter(s -> s != null && !s.isBlank())
                .toList();

        List<String> uses = Stream.of(
                        m.getUse0(), m.getUse1(), m.getUse2(),
                        m.getUse3(), m.getUse4())
                .filter(u -> u != null && !u.isBlank())
                .toList();

        return new MedicineDetailDto(
                m.getMedicineId(),
                m.getName(),
                m.getPrice(),
                m.getIsDiscontinued(),
                m.getManufacturerName(),
                m.getType(),
                m.getPackSizeLabel(),
                m.getShortComposition1(),
                m.getShortComposition2(),
                substitutes,
                m.getSideEffects(),
                uses,
                m.getChemicalClass(),
                m.getHabitForming(),
                m.getTherapeuticClass(),
                m.getActionClass()
        );
    }
}
