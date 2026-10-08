package com.example.clinical.domain;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class FlywayMigrationScriptTest {

    @Test
    @DisplayName("V1 migration script exists and defines all required tables, constraints, and indexes")
    void v1MigrationScriptContainsExactContract() throws IOException {
        ClassPathResource resource = new ClassPathResource("db/migration/V1__init_clinical_domain_schema.sql");
        assertTrue(resource.exists(), "Migration V1__init_clinical_domain_schema.sql must exist");

        String sql = new String(resource.getInputStream().readAllBytes(), StandardCharsets.UTF_8).toLowerCase();

        // 8 tables
        assertTrue(sql.contains("create table clinical_encounter"));
        assertTrue(sql.contains("create table clinical_entry"));
        assertTrue(sql.contains("create table clinical_entry_content"));
        assertTrue(sql.contains("create table prescription"));
        assertTrue(sql.contains("create table prescription_item"));
        assertTrue(sql.contains("create table clinical_order"));
        assertTrue(sql.contains("create table vital_measurement"));
        assertTrue(sql.contains("create table medication_administration"));

        // No unexpected tables
        assertFalse(sql.contains("create table patient"));
        assertFalse(sql.contains("create table doctor"));
        assertFalse(sql.contains("create table assignment"));
        assertFalse(sql.contains("create table bed"));
        assertFalse(sql.contains("create table ward"));
        assertFalse(sql.contains("create table draft"));

        // ON DELETE RESTRICT
        assertTrue(sql.contains("references clinical_encounter(encounter_id) on delete restrict"));
        assertTrue(sql.contains("references clinical_entry(entry_id) on delete restrict"));
        assertTrue(sql.contains("references prescription(entry_id) on delete restrict"));

        // Constraints
        assertTrue(sql.contains("chk_author_role"));
        assertTrue(sql.contains("chk_entry_type"));
        assertTrue(sql.contains("chk_correction_integrity"));
        assertTrue(sql.contains("uq_prescription_item_number"));
        assertTrue(sql.contains("chk_order_kind"));

        // Lineage branching protection: partial unique index on supersedes_entry_id
        assertTrue(sql.contains("create unique index uq_clinical_entry_supersedes"));
        assertTrue(sql.contains("where supersedes_entry_id is not null"));

        // Performance / timeline indexes
        assertTrue(sql.contains("idx_clinical_encounter_patient"));
        assertTrue(sql.contains("idx_clinical_entry_timeline"));
        assertTrue(sql.contains("idx_clinical_entry_encounter_type"));
        assertTrue(sql.contains("idx_clinical_entry_author_audit"));
        assertTrue(sql.contains("idx_clinical_entry_lineage"));
        assertTrue(sql.contains("idx_prescription_item_entry"));
        assertTrue(sql.contains("idx_vital_measurement_entry"));
    }
}
