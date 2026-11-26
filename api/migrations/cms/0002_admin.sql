CREATE TABLE admins (
  id TEXT PRIMARY KEY NOT NULL,
  subject TEXT NOT NULL UNIQUE,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  revoked_through INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE admin_activity (
  id INTEGER PRIMARY KEY,
  actor_id TEXT NOT NULL REFERENCES admins(id),
  action TEXT NOT NULL,
  object_id TEXT NOT NULL,
  occurred_at INTEGER NOT NULL DEFAULT (unixepoch())
);
