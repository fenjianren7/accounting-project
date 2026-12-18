-- Aktifkan extension yang berguna
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Buat schema khusus aplikasi (lebih rapi daripada public)
CREATE SCHEMA IF NOT EXISTS accounting;
GRANT USAGE ON SCHEMA accounting TO accounting_user;
GRANT CREATE ON SCHEMA accounting TO accounting_user;

-- Set search_path default
ALTER ROLE accounting_user SET search_path TO accounting, public;

-- Contoh tabel minimal (boleh dihapus nanti, agent akan generate ulang)
-- Hanya sebagai starter agar database tidak kosong total

CREATE TABLE IF NOT EXISTS accounting.chart_of_accounts (
    id              BIGSERIAL PRIMARY KEY,
    code            VARCHAR(20) NOT NULL UNIQUE,
    name            VARCHAR(255) NOT NULL,
    account_type    VARCHAR(20) NOT NULL CHECK (account_type IN ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE')),
    parent_id       BIGINT REFERENCES accounting.chart_of_accounts(id),
    is_postable     BOOLEAN NOT NULL DEFAULT true,
    is_active       BOOLEAN NOT NULL DEFAULT true,
    currency        CHAR(3) NOT NULL DEFAULT 'IDR',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE accounting.chart_of_accounts IS 'Chart of Accounts - hierarchical';