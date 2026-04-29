-- ============================================================
--  Migration 002: Create users table
--  Description: User accounts with role-based access and active status.
--  Created: 2025-04-29
--  Depends on: 001 (user_role enum)
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
    id               SERIAL PRIMARY KEY,
    name             VARCHAR(150)        NOT NULL,
    email            VARCHAR(255)        NOT NULL UNIQUE,
    password_hash    TEXT                NOT NULL,
    role             user_role           NOT NULL DEFAULT 'staff',
    is_active        BOOLEAN             NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email    ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_role     ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_active   ON users (is_active);

-- Roll back
-- DROP TABLE IF EXISTS users CASCADE;
