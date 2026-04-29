-- ============================================================
--  Migration 006: Create item_requests table
--  Description: Staff requests to consume/withdraw items from inventory.
--  Created: 2025-04-29
--  Depends on: 002 (users), 004 (items), 001 (request_status)
-- ============================================================

CREATE TABLE IF NOT EXISTS item_requests (
    id                 SERIAL PRIMARY KEY,
    item_id            INT          NOT NULL REFERENCES items (id) ON DELETE RESTRICT,
    requested_by       INT          NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    approved_by        INT                   REFERENCES users (id) ON DELETE SET NULL,
    quantity_requested INT          NOT NULL CHECK (quantity_requested > 0),
    purpose            TEXT,
    department         VARCHAR(150),
    recipient_room     VARCHAR(100),
    status             request_status NOT NULL DEFAULT 'pending',
    rejection_reason   TEXT,
    requested_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    reviewed_at        TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_requests_item         ON item_requests (item_id);
CREATE INDEX IF NOT EXISTS idx_requests_requested_by ON item_requests (requested_by);
CREATE INDEX IF NOT EXISTS idx_requests_approved_by  ON item_requests (approved_by);
CREATE INDEX IF NOT EXISTS idx_requests_status       ON item_requests (status);

-- Roll back
-- DROP TABLE IF EXISTS item_requests CASCADE;
