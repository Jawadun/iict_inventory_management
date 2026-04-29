-- ============================================================
--  Migration 004: Create items table
--  Description: Master catalog of trackable inventory items with stock levels.
--  Created: 2025-04-29
--  Depends on: 003 (item_categories)
-- ============================================================

CREATE TABLE IF NOT EXISTS items (
    id                  SERIAL PRIMARY KEY,
    category_id         INT          NOT NULL REFERENCES item_categories (id) ON DELETE RESTRICT,
    name                VARCHAR(200) NOT NULL,
    description         TEXT,
    unit                VARCHAR(50)  NOT NULL,
    current_stock       INT          NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
    low_stock_threshold INT          NOT NULL DEFAULT 0 CHECK (low_stock_threshold >= 0),
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_items_category    ON items (category_id);
CREATE INDEX IF NOT EXISTS idx_items_low_stock   ON items (current_stock) WHERE current_stock <= low_stock_threshold;

-- Roll back
-- DROP TABLE IF EXISTS items CASCADE;
