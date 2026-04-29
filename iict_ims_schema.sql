-- ============================================================
--  IICT Inventory Management System — PostgreSQL Database Schema
-- ============================================================

-- Enable UUID extension (optional, useful for future use)
-- CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
--  ENUMS
-- ============================================================

CREATE TYPE user_role AS ENUM ('admin', 'inventory_manager', 'staff');

CREATE TYPE quality_status AS ENUM ('good', 'damaged', 'partial');

CREATE TYPE bill_status AS ENUM ('paid', 'unpaid', 'pending');

CREATE TYPE request_status AS ENUM ('pending', 'approved', 'rejected', 'issued');

CREATE TYPE tender_status AS ENUM ('draft', 'published', 'closed', 'cancelled');

CREATE TYPE notification_type AS ENUM ('info', 'warning', 'alert', 'success');


-- ============================================================
--  USERS
-- ============================================================

CREATE TABLE users (
    id               SERIAL PRIMARY KEY,
    name             VARCHAR(150)        NOT NULL,
    email            VARCHAR(255)        NOT NULL UNIQUE,
    password_hash    TEXT                NOT NULL,
    role             user_role           NOT NULL DEFAULT 'staff',
    is_active        BOOLEAN             NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_email    ON users (email);
CREATE INDEX idx_users_role     ON users (role);
CREATE INDEX idx_users_active   ON users (is_active);


-- ============================================================
--  ITEM CATEGORIES
-- ============================================================

CREATE TABLE item_categories (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    description TEXT
);


-- ============================================================
--  ITEMS
-- ============================================================

CREATE TABLE items (
    id                  SERIAL PRIMARY KEY,
    category_id         INT          NOT NULL REFERENCES item_categories (id) ON DELETE RESTRICT,
    name                VARCHAR(200) NOT NULL,
    description         TEXT,
    unit                VARCHAR(50)  NOT NULL,            -- e.g. pcs, kg, litre
    current_stock       INT          NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
    low_stock_threshold INT          NOT NULL DEFAULT 0 CHECK (low_stock_threshold >= 0),
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_items_category    ON items (category_id);
CREATE INDEX idx_items_low_stock   ON items (current_stock) WHERE current_stock <= low_stock_threshold;


-- ============================================================
--  ITEM RECEIPTS
-- ============================================================

CREATE TABLE item_receipts (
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

CREATE INDEX idx_receipts_item        ON item_receipts (item_id);
CREATE INDEX idx_receipts_received_by ON item_receipts (received_by);
CREATE INDEX idx_receipts_date        ON item_receipts (receipt_date);


-- ============================================================
--  ITEM REQUESTS
-- ============================================================

CREATE TABLE item_requests (
    id                 SERIAL PRIMARY KEY,
    item_id            INT          NOT NULL REFERENCES items (id) ON DELETE RESTRICT,
    requested_by       INT          NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    approved_by        INT                   REFERENCES users (id) ON DELETE SET NULL,
    quantity_requested INT          NOT NULL CHECK (quantity_requested > 0),
    purpose            TEXT,
    department         VARCHAR(150),
    recipient_room   VARCHAR(100),
    status             request_status NOT NULL DEFAULT 'pending',
    rejection_reason   TEXT,
    requested_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    reviewed_at        TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_requests_item         ON item_requests (item_id);
CREATE INDEX idx_requests_requested_by ON item_requests (requested_by);
CREATE INDEX idx_requests_approved_by  ON item_requests (approved_by);
CREATE INDEX idx_requests_status       ON item_requests (status);


-- ============================================================
--  ITEM ISSUANCES
-- ============================================================

CREATE TABLE item_issuances (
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

CREATE INDEX idx_issuances_request   ON item_issuances (request_id);
CREATE INDEX idx_issuances_item      ON item_issuances (item_id);
CREATE INDEX idx_issuances_issued_by ON item_issuances (issued_by);
CREATE INDEX idx_issuances_date      ON item_issuances (issued_date);


-- ============================================================
--  TENDER NOTICES
-- ============================================================

CREATE TABLE tender_notices (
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

CREATE INDEX idx_tenders_created_by ON tender_notices (created_by);
CREATE INDEX idx_tenders_status     ON tender_notices (status);
CREATE INDEX idx_tenders_deadline   ON tender_notices (submission_deadline);


-- ============================================================
--  NOTIFICATIONS
-- ============================================================

CREATE TABLE notifications (
    id         SERIAL PRIMARY KEY,
    user_id    INT          NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title      VARCHAR(200) NOT NULL,
    message    TEXT         NOT NULL,
    type       notification_type NOT NULL DEFAULT 'info',
    is_read    BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user    ON notifications (user_id);
CREATE INDEX idx_notifications_unread  ON notifications (user_id) WHERE is_read = FALSE;


-- ============================================================
--  AUDIT LOGS
-- ============================================================

CREATE TABLE audit_logs (
    id         SERIAL PRIMARY KEY,
    user_id    INT          REFERENCES users (id) ON DELETE SET NULL,
    action     VARCHAR(100) NOT NULL,   -- e.g. INSERT, UPDATE, DELETE, LOGIN
    table_name VARCHAR(100),
    record_id  INT,
    details    TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_user       ON audit_logs (user_id);
CREATE INDEX idx_audit_table      ON audit_logs (table_name, record_id);
CREATE INDEX idx_audit_created_at ON audit_logs (created_at);


-- ============================================================
--  STOCK UPDATE TRIGGER
--  Automatically adjusts items.current_stock on receipt / issuance
-- ============================================================

-- Increase stock when a receipt is inserted
CREATE OR REPLACE FUNCTION fn_update_stock_on_receipt()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    UPDATE items
    SET current_stock = current_stock + NEW.quantity_received
    WHERE id = NEW.item_id;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_stock_on_receipt
AFTER INSERT ON item_receipts
FOR EACH ROW EXECUTE FUNCTION fn_update_stock_on_receipt();


-- Decrease stock when an issuance is inserted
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

CREATE TRIGGER trg_stock_on_issuance
AFTER INSERT ON item_issuances
FOR EACH ROW EXECUTE FUNCTION fn_update_stock_on_issuance();


-- ============================================================
--  HELPFUL VIEW — Low Stock Alert
-- ============================================================

CREATE VIEW v_low_stock_items AS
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
--  HELPFUL VIEW — Pending Requests
-- ============================================================

CREATE VIEW v_pending_requests AS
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
