-- Flyway Migration V5: Add PHARMACIST role and pharmacy_dispensation table

ALTER TABLE clinical_entry DROP CONSTRAINT IF EXISTS chk_author_role;
ALTER TABLE clinical_entry ADD CONSTRAINT chk_author_role
    CHECK (author_role IN ('DOCTOR', 'NURSE', 'LAB_TECHNICIAN', 'PATHOLOGIST', 'PHARMACIST'));

CREATE TABLE IF NOT EXISTS pharmacy_dispensation (
    dispensation_id UUID PRIMARY KEY,
    prescription_item_id UUID NOT NULL REFERENCES prescription_item(prescription_item_id),
    prescription_entry_id UUID NOT NULL REFERENCES clinical_entry(entry_id),
    encounter_id UUID NOT NULL REFERENCES clinical_encounter(encounter_id),
    medicine_catalog_id BIGINT REFERENCES medicine_catalog(medicine_id),
    quantity_dispensed INTEGER NOT NULL DEFAULT 1,
    batch_number VARCHAR(64),
    status VARCHAR(32) NOT NULL DEFAULT 'DISPENSED',
    dispensation_notes TEXT,
    dispensed_by_user_id BIGINT NOT NULL,
    dispensed_by_staff_id VARCHAR(64) NOT NULL,
    dispensed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_pharmacy_dispensation_item UNIQUE (prescription_item_id)
);

CREATE INDEX IF NOT EXISTS idx_pharmacy_dispensation_encounter
    ON pharmacy_dispensation (encounter_id, dispensed_at DESC);
