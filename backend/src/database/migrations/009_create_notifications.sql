-- ============================================================
--  Migration 009: Create notifications table
--  Description: In-app user notifications.
--  Created: 2025-04-29
--  Depends on: 002 (users), 001 (notification_type)
-- ============================================================

CREATE TABLE IF NOT EXISTS notifications (
    id         SERIAL PRIMARY KEY,
    user_id    INT          NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title      VARCHAR(200) NOT NULL,
    message    TEXT         NOT NULL,
    type       notification_type NOT NULL DEFAULT 'info',
    is_read    BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user    ON notifications (user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_unread  ON notifications (user_id) WHERE is_read = FALSE;

-- Roll back
-- DROP TABLE IF EXISTS notifications CASCADE;
