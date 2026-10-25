package com.example.clinical.service;

import com.example.clinical.domain.entity.MedicineCatalog;
import com.example.clinical.dto.response.MedicineDetailDto;
import com.example.clinical.dto.response.MedicineSearchResultDto;
import com.example.clinical.exception.ResourceNotFoundException;
import com.example.clinical.repository.MedicineCatalogRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageRequest;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MedicineCatalogServiceTest {

    @Mock
    private MedicineCatalogRepository medicineCatalogRepository;

    private MedicineCatalogService medicineCatalogService;

    @BeforeEach
    void setUp() {
        medicineCatalogService = new MedicineCatalogService(medicineCatalogRepository);
    }

    @Test
    @DisplayName("searchMedicines returns empty list when query is null or blank or less than 2 characters")
    void testSearchShortQuery() {
        assertTrue(medicineCatalogService.searchMedicines(null, 10).isEmpty());
        assertTrue(medicineCatalogService.searchMedicines("", 10).isEmpty());
        assertTrue(medicineCatalogService.searchMedicines("a", 10).isEmpty());
        assertTrue(medicineCatalogService.searchMedicines("  ", 10).isEmpty());

        verify(medicineCatalogRepository, never()).searchMedicines(any(), any());
    }

    @Test
    @DisplayName("searchMedicines calls repository with trimmed query and pageable limit")
    void testSearchSuccess() {
        MedicineCatalog med = new MedicineCatalog(
                1L, "Augmentin 625 Duo Tablet", new BigDecimal("223.42"), false,
                "GlaxoSmithKline", "allopathy", "strip of 10 tablets",
                "Amoxycillin (500mg)", "Clavulanic Acid (125mg)",
                "Moxikind-CV 625", null, null, null, null,
                "Vomiting, Nausea", "Treatment of Bacterial infections", null, null, null, null,
                "Penicillin", false, "ANTI INFECTIVES", "Beta-lactamase inhibitors"
        );

        when(medicineCatalogRepository.searchMedicines(eq("Augmentin"), eq(PageRequest.of(0, 15))))
                .thenReturn(List.of(med));

        List<MedicineSearchResultDto> results = medicineCatalogService.searchMedicines("  Augmentin  ", 15);

        assertNotNull(results);
        assertEquals(1, results.size());
        assertEquals("Augmentin 625 Duo Tablet", results.get(0).name());
        assertEquals(new BigDecimal("223.42"), results.get(0).price());
        assertEquals("GlaxoSmithKline", results.get(0).manufacturerName());
        assertEquals("Amoxycillin (500mg)", results.get(0).shortComposition1());
        assertFalse(results.get(0).isDiscontinued());
    }

    @Test
    @DisplayName("getMedicineById returns complete details with substitutes and uses")
    void testGetMedicineByIdSuccess() {
        MedicineCatalog med = new MedicineCatalog(
                1L, "Augmentin 625 Duo Tablet", new BigDecimal("223.42"), false,
                "GlaxoSmithKline", "allopathy", "strip of 10 tablets",
                "Amoxycillin (500mg)", "Clavulanic Acid (125mg)",
                "Moxikind-CV 625", "Moxiforce-CV 625", null, null, null,
                "Vomiting, Nausea, Diarrhea",
                "Treatment of Bacterial infections", "Respiratory tract infection", null, null, null,
                "Penicillin", false, "ANTI INFECTIVES", "Beta-lactamase inhibitors"
        );

        when(medicineCatalogRepository.findById(1L)).thenReturn(Optional.of(med));

        MedicineDetailDto detail = medicineCatalogService.getMedicineById(1L);

        assertNotNull(detail);
        assertEquals(1L, detail.medicineId());
        assertEquals("Augmentin 625 Duo Tablet", detail.name());
        assertEquals(2, detail.substitutes().size());
        assertTrue(detail.substitutes().contains("Moxikind-CV 625"));
        assertTrue(detail.substitutes().contains("Moxiforce-CV 625"));
        assertEquals(2, detail.uses().size());
        assertEquals("Vomiting, Nausea, Diarrhea", detail.sideEffects());
    }

    @Test
    @DisplayName("getMedicineById throws ResourceNotFoundException when ID does not exist")
    void testGetMedicineByIdNotFound() {
        when(medicineCatalogRepository.findById(999999L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
                medicineCatalogService.getMedicineById(999999L));
    }
}
