-- ============================================================
--  Migration 008: Create tender_notices table
--  Description: RFQ/tender publishing for procurement.
--  Created: 2025-04-29
--  Depends on: 002 (users), 001 (tender_status)
-- ============================================================

CREATE TABLE IF NOT EXISTS tender_notices (
    id                  SERIAL PRIMARY KEY,
    created_by          INT          NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    title               VARCHAR(300) NOT NULL,
    rfq_number          VARCHAR(100),
    description         TEXT,
    submission_deadline DATE,
    status              tender_status NOT NULL DEFAULT 'draft',
    published_at        TIMESTAMP WITH TIME ZONE,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tenders_created_by ON tender_notices (created_by);
CREATE INDEX IF NOT EXISTS idx_tenders_status     ON tender_notices (status);
CREATE INDEX IF NOT EXISTS idx_tenders_deadline   ON tender_notices (submission_deadline);

-- Roll back
-- DROP TABLE IF EXISTS tender_notices CASCADE;
