ALTER TABLE crm_inquiries ADD COLUMN answers TEXT NOT NULL DEFAULT '{}';
ALTER TABLE crm_inquiries ADD COLUMN received_at TEXT;
