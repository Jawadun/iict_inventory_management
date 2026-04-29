-- ============================================================
--  Migration 011: Create stock update triggers
--  Description: Automatically adjusts items.current_stock on receipt/issuance.
--  Created: 2025-04-29
--  Depends on: 004 (items), 005 (item_receipts), 007 (item_issuances)
-- ============================================================

-- ============================================================
--  Trigger: Increase stock when a receipt is inserted
-- ============================================================

CREATE OR REPLACE FUNCTION fn_update_stock_on_receipt()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    UPDATE items
    SET current_stock = current_stock + NEW.quantity_received
    WHERE id = NEW.item_id;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stock_on_receipt ON item_receipts;

CREATE TRIGGER trg_stock_on_receipt
AFTER INSERT ON item_receipts
FOR EACH ROW EXECUTE FUNCTION fn_update_stock_on_receipt();


-- ============================================================
--  Trigger: Decrease stock when an issuance is inserted
-- ============================================================

CREATE OR REPLACE FUNCTION fn_update_stock_on_issuance()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF (SELECT current_stock FROM items WHERE id = NEW.item_id) < NEW.quantity_issued THEN
        RAISE EXCEPTION 'Insufficient stock for item_id %', NEW.item_id;
    END IF;

    UPDATE items
    SET current_stock = current_stock - NEW.quantity_issued
    WHERE id = NEW.item_id;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stock_on_issuance ON item_issuances;

CREATE TRIGGER trg_stock_on_issuance
AFTER INSERT ON item_issuances
FOR EACH ROW EXECUTE FUNCTION fn_update_stock_on_issuance();

-- Roll back
-- DROP TRIGGER IF EXISTS trg_stock_on_issuance ON item_issuances;
-- DROP FUNCTION IF EXISTS fn_update_stock_on_issuance();
-- DROP TRIGGER IF EXISTS trg_stock_on_receipt ON item_receipts;
-- DROP FUNCTION IF EXISTS fn_update_stock_on_receipt();
