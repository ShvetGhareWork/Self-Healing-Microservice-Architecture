-- Flyway Migration V4: Store uploaded diagnostic report PDF documents

CREATE TABLE IF NOT EXISTS diagnostic_report_document (
    document_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_entry_id UUID NOT NULL REFERENCES clinical_entry(entry_id) ON DELETE RESTRICT,
    encounter_id UUID NOT NULL REFERENCES clinical_encounter(encounter_id) ON DELETE RESTRICT,
    file_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(128) NOT NULL,
    file_size BIGINT NOT NULL,
    pdf_bytes BYTEA NOT NULL,
    uploaded_by_user_id BIGINT NOT NULL,
    uploaded_by_staff_id VARCHAR(64) NOT NULL,
    uploaded_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_diag_doc_order
    ON diagnostic_report_document (order_entry_id, uploaded_at DESC);
