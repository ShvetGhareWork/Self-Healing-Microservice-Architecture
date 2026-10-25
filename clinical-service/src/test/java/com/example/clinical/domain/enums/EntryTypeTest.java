package com.example.clinical.domain.enums;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class EntryTypeTest {

    @Test
    @DisplayName("Doctor entry types have exactly 13 types and correct role mapping")
    void doctorEntryTypesContainExactFinalizedVocabulary() {
        assertEquals(13, EntryType.DOCTOR_TYPES.size());

        assertTrue(EntryType.DOCTOR_TYPES.contains(EntryType.CONSULTATION));
        assertTrue(EntryType.DOCTOR_TYPES.contains(EntryType.FINDINGS));
        assertTrue(EntryType.DOCTOR_TYPES.contains(EntryType.DIAGNOSIS));
        assertTrue(EntryType.DOCTOR_TYPES.contains(EntryType.DIFFERENTIAL));
        assertTrue(EntryType.DOCTOR_TYPES.contains(EntryType.TREATMENT_PLAN));
        assertTrue(EntryType.DOCTOR_TYPES.contains(EntryType.SOAP_NOTE));
        assertTrue(EntryType.DOCTOR_TYPES.contains(EntryType.PRESCRIPTION));
        assertTrue(EntryType.DOCTOR_TYPES.contains(EntryType.LAB_ORDER));
        assertTrue(EntryType.DOCTOR_TYPES.contains(EntryType.IMAGING_ORDER));
        assertTrue(EntryType.DOCTOR_TYPES.contains(EntryType.PROCEDURE_ORDER));
        assertTrue(EntryType.DOCTOR_TYPES.contains(EntryType.REFERRAL));
        assertTrue(EntryType.DOCTOR_TYPES.contains(EntryType.FOLLOW_UP));
        assertTrue(EntryType.DOCTOR_TYPES.contains(EntryType.DISCHARGE));

        for (EntryType doctorType : EntryType.DOCTOR_TYPES) {
            assertEquals(AuthorRole.DOCTOR, doctorType.getAllowedRole());
            assertTrue(doctorType.isDoctorType());
            assertFalse(doctorType.isNurseType());
        }
    }

    @Test
    @DisplayName("Nurse entry types have exactly 7 types and correct role mapping")
    void nurseEntryTypesContainExactFinalizedVocabulary() {
        assertEquals(7, EntryType.NURSE_TYPES.size());

        assertTrue(EntryType.NURSE_TYPES.contains(EntryType.VITALS));
        assertTrue(EntryType.NURSE_TYPES.contains(EntryType.MEDICATION_ADMINISTRATION));
        assertTrue(EntryType.NURSE_TYPES.contains(EntryType.NURSING_NOTE));
        assertTrue(EntryType.NURSE_TYPES.contains(EntryType.FLUID_IO));
        assertTrue(EntryType.NURSE_TYPES.contains(EntryType.INCIDENT));
        assertTrue(EntryType.NURSE_TYPES.contains(EntryType.HANDOVER));
        assertTrue(EntryType.NURSE_TYPES.contains(EntryType.FLAG_FOR_DOCTOR));

        for (EntryType nurseType : EntryType.NURSE_TYPES) {
            assertEquals(AuthorRole.NURSE, nurseType.getAllowedRole());
            assertTrue(nurseType.isNurseType());
            assertFalse(nurseType.isDoctorType());
        }
    }

    @Test
    @DisplayName("Total entry types exactly equal 20 without extra unapproved types")
    void totalEntryTypesCount() {
        assertEquals(20, EntryType.values().length);
        assertEquals(20, EntryType.DOCTOR_TYPES.size() + EntryType.NURSE_TYPES.size());
    }
}
