package com.example.clinical.service;

import com.example.clinical.client.PatientServiceClient;
import com.example.clinical.domain.entity.ClinicalEncounter;
import com.example.clinical.exception.PatientNotFoundException;
import com.example.clinical.exception.ResourceNotFoundException;
import com.example.clinical.exception.UpstreamServiceException;
import com.example.clinical.repository.ClinicalEncounterRepository;
import com.example.clinical.security.ClinicalPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EncounterServiceTest {

    @Mock
    private ClinicalEncounterRepository encounterRepository;

    @Mock
    private PatientServiceClient patientServiceClient;

    private EncounterService encounterService;

    private final ClinicalPrincipal doctorPrincipal = new ClinicalPrincipal(
            "doctor@hospital.com",
            "201",
            "DOC-01",
            Set.of("DOCTOR")
    );

    @BeforeEach
    void setUp() {
        this.encounterService = new EncounterService(encounterRepository, patientServiceClient);
    }

    @Test
    @DisplayName("Valid encounter creation verifies patient and derives server attribution")
    void createEncounterSuccess() {
        Long patientId = 1001L;
        String extRefs = "[{\"system\":\"appointment\",\"id\":\"apt-123\"}]";

        when(encounterRepository.save(any(ClinicalEncounter.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        ClinicalEncounter created = encounterService.createEncounter(patientId, extRefs, doctorPrincipal);

        verify(patientServiceClient).verifyPatientExists(patientId);
        assertNotNull(created);
        assertEquals(patientId, created.getPatientServiceId());
        assertEquals(201L, created.getCreatedByUserId());
        assertEquals("DOC-01", created.getCreatedByStaffId());
        assertEquals(extRefs, created.getExternalReferences());
        assertNotNull(created.getCreatedAt());
        assertTrue(created.getCreatedAt().isBefore(Instant.now().plusSeconds(1)));
    }

    @Test
    @DisplayName("Patient not found fails closed without saving encounter")
    void createEncounterFailsWhenPatientNotFound() {
        Long patientId = 9999L;
        doThrow(new PatientNotFoundException(patientId))
                .when(patientServiceClient).verifyPatientExists(patientId);

        assertThrows(PatientNotFoundException.class, () ->
                encounterService.createEncounter(patientId, null, doctorPrincipal)
        );

        verify(encounterRepository, never()).save(any());
    }

    @Test
    @DisplayName("Upstream patient service failure fails closed without saving encounter")
    void createEncounterFailsWhenUpstreamFails() {
        Long patientId = 1001L;
        doThrow(new UpstreamServiceException("Patient service unavailable"))
                .when(patientServiceClient).verifyPatientExists(patientId);

        assertThrows(UpstreamServiceException.class, () ->
                encounterService.createEncounter(patientId, null, doctorPrincipal)
        );

        verify(encounterRepository, never()).save(any());
    }

    @Test
    @DisplayName("Get encounter returns existing encounter")
    void getEncounterSuccess() {
        UUID encounterId = UUID.randomUUID();
        ClinicalEncounter encounter = new ClinicalEncounter(
                encounterId, 1001L, null, 201L, "DOC-01", Instant.now()
        );
        when(encounterRepository.findById(encounterId)).thenReturn(Optional.of(encounter));

        ClinicalEncounter result = encounterService.getEncounter(encounterId);
        assertEquals(encounterId, result.getEncounterId());
    }

    @Test
    @DisplayName("Get encounter throws ResourceNotFoundException for unknown ID")
    void getEncounterNotFound() {
        UUID encounterId = UUID.randomUUID();
        when(encounterRepository.findById(encounterId)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> encounterService.getEncounter(encounterId));
    }

    @Test
    @DisplayName("List encounters for patient enforces deterministic reverse-chronological ordering")
    void listEncountersDeterministicOrdering() {
        Long patientId = 1001L;
        PageRequest unsortedRequest = PageRequest.of(0, 20);

        ClinicalEncounter encounter = new ClinicalEncounter(
                UUID.randomUUID(), patientId, null, 201L, "DOC-01", Instant.now()
        );
        Page<ClinicalEncounter> expectedPage = new PageImpl<>(List.of(encounter));

        ArgumentCaptor<Pageable> pageableCaptor = ArgumentCaptor.forClass(Pageable.class);
        when(encounterRepository.findByPatientServiceId(eq(patientId), pageableCaptor.capture()))
                .thenReturn(expectedPage);

        Page<ClinicalEncounter> result = encounterService.listEncountersForPatient(patientId, unsortedRequest);

        assertNotNull(result);
        assertEquals(1, result.getContent().size());

        Pageable effectivePageable = pageableCaptor.getValue();
        Sort sort = effectivePageable.getSort();
        assertNotNull(sort.getOrderFor("createdAt"));
        assertTrue(sort.getOrderFor("createdAt").isDescending());
        assertNotNull(sort.getOrderFor("encounterId"));
        assertTrue(sort.getOrderFor("encounterId").isAscending());
    }
}
