CREATE TABLE IF NOT EXISTS crm_inquiry_photos (
  inquiry_id TEXT NOT NULL REFERENCES crm_inquiries(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK(position BETWEEN 0 AND 2),
  photo BLOB NOT NULL CHECK(length(photo) BETWEEN 1 AND 184320),
  PRIMARY KEY(inquiry_id, position)
);
