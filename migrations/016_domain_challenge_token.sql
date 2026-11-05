BEGIN;

-- Bảng lưu trữ mã xác thực DNS TXT (Domain Challenge Token) cố định cho từng API
-- Giúp Provider không bị mất mã hoặc bị đổi mã ngẫu nhiên khi tải lại trang hoặc chuyển tab.
CREATE TABLE IF NOT EXISTS api_domain_challenge_tokens (
    api_id INTEGER PRIMARY KEY REFERENCES apis(id) ON DELETE CASCADE,
    hostname VARCHAR(253) NOT NULL,
    record_type VARCHAR(10) NOT NULL DEFAULT 'TXT',
    record_name VARCHAR(253) NOT NULL,
    record_value TEXT NOT NULL,
    challenge_expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_domain_challenge_tokens_hostname 
    ON api_domain_challenge_tokens(api_id, hostname);

COMMIT;

