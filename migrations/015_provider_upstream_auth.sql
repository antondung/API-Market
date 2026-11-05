BEGIN;

-- Sprint 4 addition: Upstream authentication for Provider APIs.
-- Allows Providers to configure their upstream API key or Bearer token
-- so the API Gateway can authenticate requests against the Provider's server.

ALTER TABLE apis
    ADD COLUMN IF NOT EXISTS upstream_auth_type VARCHAR(20) NOT NULL DEFAULT 'none',
    ADD COLUMN IF NOT EXISTS upstream_auth_header VARCHAR(100) DEFAULT 'Authorization',
    ADD COLUMN IF NOT EXISTS upstream_auth_value TEXT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_apis_upstream_auth_type'
    ) THEN
        ALTER TABLE apis
            ADD CONSTRAINT chk_apis_upstream_auth_type
            CHECK (upstream_auth_type IN ('none', 'bearer', 'header'));
    END IF;
END $$;

ALTER TABLE gateway_routes
    ADD COLUMN IF NOT EXISTS upstream_auth_type VARCHAR(20) NOT NULL DEFAULT 'none',
    ADD COLUMN IF NOT EXISTS upstream_auth_header VARCHAR(100) DEFAULT 'Authorization',
    ADD COLUMN IF NOT EXISTS upstream_auth_value TEXT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_gateway_routes_upstream_auth_type'
    ) THEN
        ALTER TABLE gateway_routes
            ADD CONSTRAINT chk_gateway_routes_upstream_auth_type
            CHECK (upstream_auth_type IN ('none', 'bearer', 'header'));
    END IF;
END $$;

COMMIT;

