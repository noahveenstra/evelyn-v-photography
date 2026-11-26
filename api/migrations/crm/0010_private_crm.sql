CREATE TABLE crm_inquiries (
  id TEXT PRIMARY KEY, request_key TEXT UNIQUE NOT NULL, digest TEXT NOT NULL,
  name TEXT NOT NULL, email TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new'
);
CREATE TABLE crm_clients (
  id TEXT PRIMARY KEY, inquiry_id TEXT UNIQUE REFERENCES crm_inquiries(id),
  name TEXT NOT NULL, email TEXT NOT NULL
);
CREATE TABLE crm_notes (id TEXT PRIMARY KEY, client_id TEXT NOT NULL REFERENCES crm_clients(id), body TEXT NOT NULL);
CREATE TABLE crm_bookings (id TEXT PRIMARY KEY, client_id TEXT NOT NULL REFERENCES crm_clients(id), status TEXT NOT NULL, event_date TEXT NOT NULL);
CREATE TABLE crm_templates (
  id TEXT NOT NULL, version INTEGER NOT NULL, fields TEXT NOT NULL, PRIMARY KEY(id, version)
);
CREATE TABLE crm_instances (
  id TEXT PRIMARY KEY, client_id TEXT NOT NULL REFERENCES crm_clients(id),
  template_id TEXT NOT NULL, template_version INTEGER NOT NULL,
  answers TEXT NOT NULL DEFAULT '{}', revision INTEGER NOT NULL DEFAULT 0,
  submitted INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY(template_id, template_version) REFERENCES crm_templates(id, version)
);
CREATE TABLE crm_links (
  digest TEXT PRIMARY KEY, instance_id TEXT NOT NULL REFERENCES crm_instances(id), expires INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE crm_outbox (
  inquiry_id TEXT PRIMARY KEY REFERENCES crm_inquiries(id), due INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0, lease TEXT, sent INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX crm_pending ON crm_outbox(sent,due);
CREATE TABLE crm_fake_receipts (inquiry_id TEXT PRIMARY KEY REFERENCES crm_inquiries(id));
CREATE TABLE crm_limits (bucket TEXT PRIMARY KEY, window INTEGER NOT NULL, hits INTEGER NOT NULL);
CREATE TABLE crm_activity (seq INTEGER PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, object_id TEXT NOT NULL, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
