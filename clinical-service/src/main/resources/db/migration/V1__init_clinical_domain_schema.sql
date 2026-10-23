-- Flyway Migration V1: Initial Clinical Domain Schema
-- Database: heal_clinical
-- Source of Truth: .gsd/DATABASE.md

-- 1. clinical_encounter
CREATE TABLE clinical_encounter (
    encounter_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_service_id BIGINT NOT NULL,
    external_references JSONB,
    created_by_user_id BIGINT NOT NULL,
    created_by_staff_id VARCHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);

-- 2. clinical_entry
CREATE TABLE clinical_entry (
    entry_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    encounter_id UUID NOT NULL REFERENCES clinical_encounter(encounter_id) ON DELETE RESTRICT,
    entry_type VARCHAR(40) NOT NULL,
    author_user_id BIGINT NOT NULL,
    author_staff_id VARCHAR(64) NOT NULL,
    author_role VARCHAR(16) NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL,
    attested_at TIMESTAMPTZ,
    correction_root_entry_id UUID REFERENCES clinical_entry(entry_id) ON DELETE RESTRICT,
    supersedes_entry_id UUID REFERENCES clinical_entry(entry_id) ON DELETE RESTRICT,
    correction_reason TEXT,
    CONSTRAINT chk_author_role CHECK (author_role IN ('DOCTOR', 'NURSE')),
    CONSTRAINT chk_entry_type CHECK (entry_type IN (
        'CONSULTATION', 'FINDINGS', 'DIAGNOSIS', 'DIFFERENTIAL', 'TREATMENT_PLAN',
        'SOAP_NOTE', 'PRESCRIPTION', 'LAB_ORDER', 'IMAGING_ORDER', 'PROCEDURE_ORDER',
        'REFERRAL', 'FOLLOW_UP', 'DISCHARGE', 'VITALS', 'MEDICATION_ADMINISTRATION',
        'NURSING_NOTE', 'FLUID_IO', 'INCIDENT', 'HANDOVER', 'FLAG_FOR_DOCTOR'
    )),
    CONSTRAINT chk_correction_integrity CHECK (
        (correction_root_entry_id IS NULL AND supersedes_entry_id IS NULL AND correction_reason IS NULL) OR
        (correction_root_entry_id IS NOT NULL AND supersedes_entry_id IS NOT NULL AND correction_reason IS NOT NULL AND length(trim(correction_reason)) > 0)
    )
);

-- 3. clinical_entry_content
CREATE TABLE clinical_entry_content (
    entry_id UUID PRIMARY KEY REFERENCES clinical_entry(entry_id) ON DELETE RESTRICT,
    content JSONB NOT NULL
);

-- 4. prescription
CREATE TABLE prescription (
    entry_id UUID PRIMARY KEY REFERENCES clinical_entry(entry_id) ON DELETE RESTRICT
);

-- prescription_item
CREATE TABLE prescription_item (
    prescription_item_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prescription_entry_id UUID NOT NULL REFERENCES prescription(entry_id) ON DELETE RESTRICT,
    item_number INTEGER NOT NULL CHECK (item_number > 0),
    medication_display TEXT NOT NULL,
    catalog_code VARCHAR(128),
    dose_value NUMERIC NOT NULL,
    dose_unit VARCHAR(32) NOT NULL,
    route VARCHAR(64) NOT NULL,
    frequency VARCHAR(128) NOT NULL,
    duration VARCHAR(64) NOT NULL,
    CONSTRAINT uq_prescription_item_number UNIQUE (prescription_entry_id, item_number)
);

-- 5. clinical_order
CREATE TABLE clinical_order (
    entry_id UUID PRIMARY KEY REFERENCES clinical_entry(entry_id) ON DELETE RESTRICT,
    order_kind VARCHAR(16) NOT NULL,
    requested_item TEXT NOT NULL,
    catalog_code VARCHAR(128),
    priority VARCHAR(16),
    indication TEXT,
    details JSONB,
    CONSTRAINT chk_order_kind CHECK (order_kind IN ('LAB', 'IMAGING', 'PROCEDURE'))
);

-- 6. vital_measurement
CREATE TABLE vital_measurement (
    measurement_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entry_id UUID NOT NULL REFERENCES clinical_entry(entry_id) ON DELETE RESTRICT,
    measurement_type VARCHAR(40) NOT NULL,
    numeric_value NUMERIC NOT NULL,
    unit VARCHAR(32) NOT NULL,
    observed_at TIMESTAMPTZ NOT NULL
);

-- 7. medication_administration
CREATE TABLE medication_administration (
    entry_id UUID PRIMARY KEY REFERENCES clinical_entry(entry_id) ON DELETE RESTRICT,
    prescription_item_id UUID REFERENCES prescription_item(prescription_item_id) ON DELETE RESTRICT,
    medication_display TEXT NOT NULL,
    dose_value NUMERIC NOT NULL,
    dose_unit VARCHAR(32) NOT NULL,
    route VARCHAR(64) NOT NULL,
    administered_at TIMESTAMPTZ NOT NULL
);

-- Indexes
CREATE INDEX idx_clinical_encounter_patient 
    ON clinical_encounter (patient_service_id, created_at DESC, encounter_id);

CREATE INDEX idx_clinical_entry_timeline 
    ON clinical_entry (encounter_id, recorded_at ASC, entry_id ASC);

CREATE INDEX idx_clinical_entry_encounter_type 
    ON clinical_entry (encounter_id, entry_type, recorded_at ASC, entry_id ASC);

CREATE INDEX idx_clinical_entry_author_audit 
    ON clinical_entry (author_user_id, recorded_at DESC);

CREATE INDEX idx_clinical_entry_lineage 
    ON clinical_entry (correction_root_entry_id, recorded_at ASC, entry_id ASC);

CREATE UNIQUE INDEX uq_clinical_entry_supersedes 
    ON clinical_entry (supersedes_entry_id) 
    WHERE supersedes_entry_id IS NOT NULL;

CREATE INDEX idx_prescription_item_entry 
    ON prescription_item (prescription_entry_id, item_number);

CREATE INDEX idx_vital_measurement_entry 
    ON vital_measurement (entry_id, observed_at, measurement_id);
