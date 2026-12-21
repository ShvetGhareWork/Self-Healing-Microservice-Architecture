-- Flyway Migration V6: Comprehensive Admission Metadata & Conditional Special Admission Profiles

CREATE TABLE IF NOT EXISTS admission_metadata (
    admission_id UUID PRIMARY KEY,
    encounter_id UUID NOT NULL UNIQUE REFERENCES clinical_encounter(encounter_id),
    admission_number VARCHAR(40) NOT NULL UNIQUE,
    hospital_id VARCHAR(32) DEFAULT 'HOSP-MAIN',
    branch_id VARCHAR(32) DEFAULT 'BR-01',
    admission_date_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    admission_type VARCHAR(32) NOT NULL DEFAULT 'ELECTIVE',
    admission_category VARCHAR(32) NOT NULL DEFAULT 'MEDICAL',
    admission_source VARCHAR(32) DEFAULT 'OPD',
    referring_hospital TEXT,
    referring_doctor TEXT,
    attending_doctor_staff_id VARCHAR(64),
    consulting_doctor_staff_id VARCHAR(64),
    department VARCHAR(128),
    speciality VARCHAR(128),
    nursing_station VARCHAR(64),
    ward VARCHAR(64),
    room_number VARCHAR(32),
    bed_number VARCHAR(32),
    bed_category VARCHAR(32),
    bed_occupancy_status VARCHAR(32) DEFAULT 'OCCUPIED',
    expected_los_days INTEGER,
    isolation_requirement VARCHAR(64),
    special_care_requirement VARCHAR(64),
    admission_reason TEXT,
    chief_complaint TEXT,
    symptoms_duration VARCHAR(64),
    provisional_diagnosis TEXT,
    final_diagnosis TEXT,
    planned_procedure TEXT,
    admission_status VARCHAR(32) NOT NULL DEFAULT 'ADMITTED',
    checklist_status VARCHAR(32) NOT NULL DEFAULT 'COMPLETE',
    remarks TEXT,
    special_admission_json JSONB
);

CREATE INDEX IF NOT EXISTS idx_admission_metadata_encounter
    ON admission_metadata (encounter_id);
