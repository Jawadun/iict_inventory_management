-- ============================================================
--  Migration 012: Create views (Low Stock, Pending Requests)
--  Description: Helpful query views for dashboard and reporting.
--  Created: 2025-04-29
--  Depends on: 004 (items), 003 (item_categories), 006 (item_requests), 002 (users)
-- ============================================================

-- ============================================================
--  View: Low Stock Alert
-- ============================================================

CREATE OR REPLACE VIEW v_low_stock_items AS
SELECT
    i.id,
    i.name,
    c.name          AS category,
    i.unit,
    i.current_stock,
    i.low_stock_threshold
FROM items i
JOIN item_categories c ON c.id = i.category_id
WHERE i.current_stock <= i.low_stock_threshold
ORDER BY i.current_stock ASC;


-- ============================================================
--  View: Pending Requests
-- ============================================================

CREATE OR REPLACE VIEW v_pending_requests AS
SELECT
    r.id,
    r.requested_at,
    i.name          AS item_name,
    r.quantity_requested,
    r.department,
    r.purpose,
    u.name          AS requested_by
FROM item_requests r
JOIN items i ON i.id = r.item_id
JOIN users u ON u.id = r.requested_by
WHERE r.status = 'pending'
ORDER BY r.requested_at ASC;

-- Roll back
-- DROP VIEW IF EXISTS v_pending_requests;
-- DROP VIEW IF EXISTS v_low_stock_items;
