-- Flyway Migration V2: Medicine Catalog Schema & Fast Trigram Search Indexes
-- Database: heal_clinical

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS medicine_catalog (
    medicine_id BIGINT PRIMARY KEY,
    name TEXT NOT NULL,
    price NUMERIC(12, 2),
    is_discontinued BOOLEAN DEFAULT FALSE,
    manufacturer_name TEXT,
    type VARCHAR(64),
    pack_size_label TEXT,
    short_composition1 TEXT,
    short_composition2 TEXT,
    substitute0 TEXT,
    substitute1 TEXT,
    substitute2 TEXT,
    substitute3 TEXT,
    substitute4 TEXT,
    side_effects TEXT,
    use0 TEXT,
    use1 TEXT,
    use2 TEXT,
    use3 TEXT,
    use4 TEXT,
    chemical_class TEXT,
    habit_forming BOOLEAN DEFAULT FALSE,
    therapeutic_class TEXT,
    action_class TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Fast GIN Trigram index for fuzzy / typeahead auto-complete search by medicine name
CREATE INDEX IF NOT EXISTS idx_medicine_catalog_name_trgm 
    ON medicine_catalog USING gin (name gin_trgm_ops);

-- Trigram index for search by active composition / salt
CREATE INDEX IF NOT EXISTS idx_medicine_catalog_comp1_trgm 
    ON medicine_catalog USING gin (short_composition1 gin_trgm_ops);

-- Indexes for manufacturer and therapeutic class queries
CREATE INDEX IF NOT EXISTS idx_medicine_catalog_manufacturer 
    ON medicine_catalog (manufacturer_name);

CREATE INDEX IF NOT EXISTS idx_medicine_catalog_therapeutic_class 
    ON medicine_catalog (therapeutic_class);

CREATE INDEX IF NOT EXISTS idx_medicine_catalog_discontinued 
    ON medicine_catalog (is_discontinued);
