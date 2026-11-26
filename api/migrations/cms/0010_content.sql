CREATE TABLE content_pages (
  id TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  draft TEXT NOT NULL,
  published INTEGER,
  dirty INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE content_versions (
  page TEXT NOT NULL REFERENCES content_pages(id),
  revision INTEGER NOT NULL,
  document TEXT NOT NULL,
  actor TEXT NOT NULL REFERENCES admins(id),
  created INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (page, revision)
);
-- Each guard is inserted and cleared within the same D1 batch.
CREATE TABLE content_guard (ok INTEGER NOT NULL CONSTRAINT content_precondition CHECK(ok = 1));
CREATE TABLE content_draft_revisions (
  page TEXT NOT NULL REFERENCES content_pages(id),
  revision INTEGER NOT NULL,
  document TEXT NOT NULL,
  actor TEXT NOT NULL REFERENCES admins(id),
  PRIMARY KEY (page, revision)
);
