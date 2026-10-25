package com.example.clinical.repository;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.repository.Modifying;

import java.lang.reflect.Method;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RepositoryDesignTest {

    private static final List<Class<?>> CLINICAL_REPOSITORIES = List.of(
            ClinicalEncounterRepository.class,
            ClinicalEntryRepository.class,
            ClinicalEntryContentRepository.class,
            PrescriptionRepository.class,
            PrescriptionItemRepository.class,
            ClinicalOrderRepository.class,
            VitalMeasurementRepository.class,
            MedicationAdministrationRepository.class
    );

    @Test
    @DisplayName("All Clinical repositories inherit from ImmutableRepository")
    void repositoriesExtendImmutableRepository() {
        for (Class<?> repo : CLINICAL_REPOSITORIES) {
            assertTrue(ImmutableRepository.class.isAssignableFrom(repo),
                    repo.getSimpleName() + " must extend ImmutableRepository");
        }
    }

    @Test
    @DisplayName("No Clinical repository exposes or inherits delete methods")
    void noDeleteMethodsOnRepositories() {
        for (Class<?> repo : CLINICAL_REPOSITORIES) {
            for (Method method : repo.getMethods()) {
                String methodName = method.getName().toLowerCase();
                assertFalse(methodName.startsWith("delete"),
                        repo.getSimpleName() + " must NOT expose delete method: " + method.getName());
                assertFalse(methodName.startsWith("remove"),
                        repo.getSimpleName() + " must NOT expose remove method: " + method.getName());
            }
        }
    }

    @Test
    @DisplayName("No Clinical repository declares @Modifying update queries")
    void noModifyingQueriesOnRepositories() {
        for (Class<?> repo : CLINICAL_REPOSITORIES) {
            for (Method method : repo.getDeclaredMethods()) {
                assertFalse(method.isAnnotationPresent(Modifying.class),
                        repo.getSimpleName() + " must NOT declare @Modifying method: " + method.getName());
                String methodName = method.getName().toLowerCase();
                assertFalse(methodName.startsWith("update"),
                        repo.getSimpleName() + " must NOT declare update method: " + method.getName());
            }
        }
    }
}
