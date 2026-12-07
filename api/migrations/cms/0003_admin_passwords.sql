CREATE TABLE admin_passwords (
  actor_id TEXT PRIMARY KEY NOT NULL REFERENCES admins(id),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL
);

CREATE TABLE admin_password_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  actor_id TEXT NOT NULL REFERENCES admin_passwords(actor_id) ON DELETE CASCADE,
  issued_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX admin_password_sessions_actor ON admin_password_sessions(actor_id);
CREATE INDEX admin_password_sessions_expiry ON admin_password_sessions(expires_at);

CREATE TRIGGER admin_password_changed
AFTER UPDATE OF email,password_hash ON admin_passwords
BEGIN
  DELETE FROM admin_password_sessions WHERE actor_id=OLD.actor_id;
END;

CREATE TRIGGER admin_disabled
AFTER UPDATE OF active ON admins
WHEN NEW.active=0
BEGIN
  DELETE FROM admin_password_sessions WHERE actor_id=OLD.id;
END;

CREATE TABLE admin_login_limits (
  client_hash TEXT PRIMARY KEY NOT NULL,
  attempts INTEGER NOT NULL,
  resets_at INTEGER NOT NULL
);
CREATE INDEX admin_login_limits_expiry ON admin_login_limits(resets_at);
