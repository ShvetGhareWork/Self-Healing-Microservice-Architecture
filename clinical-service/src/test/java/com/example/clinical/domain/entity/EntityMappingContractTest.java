package com.example.clinical.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Field;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class EntityMappingContractTest {

    private static final Map<Class<?>, String> EXPECTED_TABLE_NAMES = Map.of(
            ClinicalEncounter.class, "clinical_encounter",
            ClinicalEntry.class, "clinical_entry",
            ClinicalEntryContent.class, "clinical_entry_content",
            Prescription.class, "prescription",
            PrescriptionItem.class, "prescription_item",
            ClinicalOrder.class, "clinical_order",
            VitalMeasurement.class, "vital_measurement",
            MedicationAdministration.class, "medication_administration"
    );

    @Test
    @DisplayName("All entities map to expected table names per DATABASE.md")
    void entityTableNamesMatchSchemaContract() {
        for (Map.Entry<Class<?>, String> entry : EXPECTED_TABLE_NAMES.entrySet()) {
            Class<?> clazz = entry.getKey();
            String expectedTable = entry.getValue();

            assertTrue(clazz.isAnnotationPresent(Entity.class), clazz.getSimpleName() + " must have @Entity");
            Table table = clazz.getAnnotation(Table.class);
            assertNotNull(table, clazz.getSimpleName() + " must have @Table");
            assertEquals(expectedTable, table.name(), clazz.getSimpleName() + " table name mismatch");
        }
    }

    @Test
    @DisplayName("All persisted columns have updatable = false safeguard")
    void allPersistedColumnsAreNotUpdatable() {
        for (Class<?> clazz : EXPECTED_TABLE_NAMES.keySet()) {
            for (Field field : clazz.getDeclaredFields()) {
                Column column = field.getAnnotation(Column.class);
                if (column != null) {
                    assertFalse(column.updatable(),
                            clazz.getSimpleName() + "." + field.getName() + " must have updatable = false");
                }
            }
        }
    }

    @Test
    @DisplayName("All entity primary keys are UUID")
    void primaryKeysAreUuid() {
        for (Class<?> clazz : EXPECTED_TABLE_NAMES.keySet()) {
            boolean foundId = false;
            for (Field field : clazz.getDeclaredFields()) {
                if (field.isAnnotationPresent(Id.class)) {
                    assertEquals(UUID.class, field.getType(),
                            clazz.getSimpleName() + "." + field.getName() + " primary key must be UUID");
                    foundId = true;
                }
            }
            assertTrue(foundId, clazz.getSimpleName() + " must have @Id field");
        }
    }

    @Test
    @DisplayName("External IDs use Long and timestamps use Instant")
    void typesMatchContract() throws NoSuchFieldException {
        assertEquals(Long.class, ClinicalEncounter.class.getDeclaredField("patientServiceId").getType());
        assertEquals(Long.class, ClinicalEncounter.class.getDeclaredField("createdByUserId").getType());
        assertEquals(Instant.class, ClinicalEncounter.class.getDeclaredField("createdAt").getType());

        assertEquals(Long.class, ClinicalEntry.class.getDeclaredField("authorUserId").getType());
        assertEquals(Instant.class, ClinicalEntry.class.getDeclaredField("recordedAt").getType());
        assertEquals(Instant.class, ClinicalEntry.class.getDeclaredField("attestedAt").getType());

        assertEquals(Instant.class, VitalMeasurement.class.getDeclaredField("observedAt").getType());
        assertEquals(Instant.class, MedicationAdministration.class.getDeclaredField("administeredAt").getType());
    }

    @Test
    @DisplayName("Enum fields are persisted as STRING")
    void enumsPersistedAsString() throws NoSuchFieldException {
        Field entryTypeField = ClinicalEntry.class.getDeclaredField("entryType");
        Enumerated entryTypeEnum = entryTypeField.getAnnotation(Enumerated.class);
        assertNotNull(entryTypeEnum);
        assertEquals(EnumType.STRING, entryTypeEnum.value());

        Field authorRoleField = ClinicalEntry.class.getDeclaredField("authorRole");
        Enumerated authorRoleEnum = authorRoleField.getAnnotation(Enumerated.class);
        assertNotNull(authorRoleEnum);
        assertEquals(EnumType.STRING, authorRoleEnum.value());

        Field orderKindField = ClinicalOrder.class.getDeclaredField("orderKind");
        Enumerated orderKindEnum = orderKindField.getAnnotation(Enumerated.class);
        assertNotNull(orderKindEnum);
        assertEquals(EnumType.STRING, orderKindEnum.value());
    }
}
