CREATE TABLE IF NOT EXISTS preview_accounts (
  email TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS preview_sessions (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL REFERENCES preview_accounts(email) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS preview_sessions_email ON preview_sessions(email);

CREATE INDEX IF NOT EXISTS preview_sessions_expiry ON preview_sessions(expires_at);

CREATE TRIGGER IF NOT EXISTS preview_password_changed
AFTER UPDATE OF password_hash ON preview_accounts
BEGIN
  DELETE FROM preview_sessions WHERE email = OLD.email;
END;

CREATE TABLE IF NOT EXISTS preview_login_limits (
  client_hash TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS preview_login_limits_expiry ON preview_login_limits(reset_at);
