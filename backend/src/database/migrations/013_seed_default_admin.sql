-- ============================================================
--  Migration 013: Seed default admin user
--  Description: Creates a default admin account for first-time setup.
--  IMPORTANT: Change the password hash before deploying to production.
--  Created: 2025-04-29
--  Depends on: 002 (users)
-- ============================================================

-- Default admin: admin@iict.local / Admin@1234
-- Password hash for 'Admin@1234' using bcrypt rounds=12
-- Generate a new hash for production: bcrypt.hash('YourSecurePassword', 12)

INSERT INTO users (name, email, password_hash, role, is_active)
SELECT 'System Admin', 'admin@iict.local', '$2b$12$LJ3m4ys3Lk6T5z6qR5zGzOe1zK3m4ys3Lk6T5z6qR5zGzOe1zK3m4', 'admin', TRUE
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'admin@iict.local');

-- ============================================================
--  Roll back
-- ============================================================
-- DELETE FROM users WHERE email = 'admin@iict.local';
