-- ============================================================
--  Migration 003: Create item_categories table
--  Description: Classification groups for inventory items.
--  Created: 2025-04-29
-- ============================================================

CREATE TABLE IF NOT EXISTS item_categories (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    description TEXT
);

-- Roll back
-- DROP TABLE IF EXISTS item_categories CASCADE;
