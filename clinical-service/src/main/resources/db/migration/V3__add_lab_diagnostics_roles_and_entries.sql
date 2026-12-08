-- Flyway Migration V3: Add Laboratory Technician & Pathologist roles and diagnostic lifecycle entry types

ALTER TABLE clinical_entry DROP CONSTRAINT IF EXISTS chk_author_role;
ALTER TABLE clinical_entry ADD CONSTRAINT chk_author_role
    CHECK (author_role IN ('DOCTOR', 'NURSE', 'LAB_TECHNICIAN', 'PATHOLOGIST'));

ALTER TABLE clinical_entry DROP CONSTRAINT IF EXISTS chk_entry_type;
ALTER TABLE clinical_entry ADD CONSTRAINT chk_entry_type
    CHECK (entry_type IN (
        'CONSULTATION', 'FINDINGS', 'DIAGNOSIS', 'DIFFERENTIAL', 'TREATMENT_PLAN',
        'SOAP_NOTE', 'PRESCRIPTION', 'LAB_ORDER', 'IMAGING_ORDER', 'PROCEDURE_ORDER',
        'REFERRAL', 'FOLLOW_UP', 'DISCHARGE', 'VITALS', 'MEDICATION_ADMINISTRATION',
        'NURSING_NOTE', 'FLUID_IO', 'INCIDENT', 'HANDOVER', 'FLAG_FOR_DOCTOR',
        'SPECIMEN_COLLECTION', 'LAB_RESULT', 'PATHOLOGY_REPORT'
    ));

CREATE INDEX IF NOT EXISTS idx_clinical_entry_type_recorded
    ON clinical_entry (entry_type, recorded_at DESC);
