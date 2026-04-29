-- ============================================================
--  Migration 010: Create audit_logs table
--  Description: System-wide audit trail of actions.
--  Created: 2025-04-29
--  Depends on: 002 (users)
-- ============================================================

CREATE TABLE IF NOT EXISTS audit_logs (
    id         SERIAL PRIMARY KEY,
    user_id    INT          REFERENCES users (id) ON DELETE SET NULL,
    action     VARCHAR(100) NOT NULL,
    table_name VARCHAR(100),
    record_id  INT,
    details    TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_user       ON audit_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_audit_table      ON audit_logs (table_name, record_id);
CREATE INDEX IF NOT EXISTS idx_audit_created_at ON audit_logs (created_at);

-- Roll back
-- DROP TABLE IF EXISTS audit_logs CASCADE;
