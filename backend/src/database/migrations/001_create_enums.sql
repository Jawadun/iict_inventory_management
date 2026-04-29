-- ============================================================
--  Migration 001: Create ENUMs
--  Description: Defines all custom enum types used across the schema.
--  Created: 2025-04-29
-- ============================================================

-- Roll forward
DO $$ BEGIN

    CREATE TYPE user_role AS ENUM ('admin', 'inventory_manager', 'staff');
    EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE quality_status AS ENUM ('good', 'damaged', 'partial');
    EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE bill_status AS ENUM ('paid', 'unpaid', 'pending');
    EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE request_status AS ENUM ('pending', 'approved', 'rejected', 'issued');
    EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE tender_status AS ENUM ('draft', 'published', 'closed', 'cancelled');
    EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE notification_type AS ENUM ('info', 'warning', 'alert', 'success');
    EXCEPTION WHEN duplicate_object THEN null;
END $$;

-- Roll back
-- DROP TYPE IF EXISTS notification_type;
-- DROP TYPE IF EXISTS tender_status;
-- DROP TYPE IF EXISTS request_status;
-- DROP TYPE IF EXISTS bill_status;
-- DROP TYPE IF EXISTS quality_status;
-- DROP TYPE IF EXISTS user_role;
