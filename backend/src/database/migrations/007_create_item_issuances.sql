-- ============================================================
--  Migration 007: Create item_issuances table
--  Description: Actual stock disbursements (fulfilled requests or ad-hoc).
--  Created: 2025-04-29
--  Depends on: 002 (users), 004 (items), 006 (item_requests)
-- ============================================================

CREATE TABLE IF NOT EXISTS item_issuances (
    id               SERIAL PRIMARY KEY,
    request_id       INT  REFERENCES item_requests (id) ON DELETE SET NULL,
    item_id          INT  NOT NULL REFERENCES items (id) ON DELETE RESTRICT,
    issued_by        INT  NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    quantity_issued  INT  NOT NULL CHECK (quantity_issued > 0),
    recipient_name   VARCHAR(150),
    recipient_room   VARCHAR(100),
    recipient_dept   VARCHAR(150),
    issued_date      DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_issuances_request   ON item_issuances (request_id);
CREATE INDEX IF NOT EXISTS idx_issuances_item      ON item_issuances (item_id);
CREATE INDEX IF NOT EXISTS idx_issuances_issued_by ON item_issuances (issued_by);
CREATE INDEX IF NOT EXISTS idx_issuances_date      ON item_issuances (issued_date);

-- Roll back
-- DROP TABLE IF EXISTS item_issuances CASCADE;
