-- Exécuter ce script dans l'éditeur SQL de Neon (console Neon) avant le premier déploiement.

CREATE TABLE IF NOT EXISTS applications (
  id BIGSERIAL PRIMARY KEY,
  ref_number TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'received',
  kind TEXT NOT NULL,
  profile TEXT NOT NULL,
  purpose TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  months INTEGER NOT NULL,
  monthly NUMERIC NOT NULL,
  tann NUMERIC NOT NULL,
  taeg NUMERIC NOT NULL,
  mtic NUMERIC NOT NULL,
  civility TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  birth DATE NOT NULL,
  country TEXT NOT NULL,
  city TEXT NOT NULL,
  employment TEXT NOT NULL,
  seniority TEXT NOT NULL,
  income NUMERIC NOT NULL,
  charges NUMERIC NOT NULL DEFAULT 0,
  housing TEXT NOT NULL,
  iban TEXT,
  consent BOOLEAN NOT NULL DEFAULT FALSE,
  marketing BOOLEAN NOT NULL DEFAULT FALSE,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS documents (
  id BIGSERIAL PRIMARY KEY,
  application_id BIGINT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  original_name TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS uploads (
  id TEXT PRIMARY KEY,
  file_data BYTEA NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_documents_application ON documents(application_id);
CREATE INDEX IF NOT EXISTS idx_applications_created_at ON applications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);
