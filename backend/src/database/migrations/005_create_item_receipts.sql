-- ============================================================
--  Migration 005: Create item_receipts table
--  Description: Records of incoming stock (purchases/deliveries).
--  Created: 2025-04-29
--  Depends on: 002 (users), 004 (items), 001 (quality_status, bill_status)
-- ============================================================

CREATE TABLE IF NOT EXISTS item_receipts (
    id                SERIAL PRIMARY KEY,
    item_id           INT          NOT NULL REFERENCES items (id) ON DELETE RESTRICT,
    received_by       INT          NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    quantity_received INT          NOT NULL CHECK (quantity_received > 0),
    supplier_name     VARCHAR(200),
    challan_no        VARCHAR(100),
    quality_status    quality_status NOT NULL DEFAULT 'good',
    bill_status       bill_status    NOT NULL DEFAULT 'unpaid',
    receipt_date      DATE           NOT NULL DEFAULT CURRENT_DATE,
    created_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_receipts_item        ON item_receipts (item_id);
CREATE INDEX IF NOT EXISTS idx_receipts_received_by ON item_receipts (received_by);
CREATE INDEX IF NOT EXISTS idx_receipts_date        ON item_receipts (receipt_date);

-- Roll back
-- DROP TABLE IF EXISTS item_receipts CASCADE;
