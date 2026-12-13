CREATE TABLE crm_mail (
  id TEXT PRIMARY KEY,
  inquiry_id TEXT NOT NULL REFERENCES crm_inquiries(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('alert','confirmation','reply')),
  body TEXT,
  actor TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  due INTEGER NOT NULL DEFAULT 0,
  lease TEXT,
  message_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX crm_mail_due ON crm_mail(message_id,due);
