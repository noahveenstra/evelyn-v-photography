CREATE TABLE media_assets (
  id TEXT PRIMARY KEY NOT NULL,
  checksum TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  alt TEXT NOT NULL DEFAULT '',
  rating INTEGER CHECK (rating BETWEEN 1 AND 5),
  favorite INTEGER NOT NULL DEFAULT 0 CHECK(favorite IN (0,1)),
  crop TEXT NOT NULL DEFAULT '[0,0,1,1]',
  focal TEXT NOT NULL DEFAULT '[0.5,0.5]',
  render_id TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE media_groups (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('category','collection')),
  name TEXT NOT NULL,
  UNIQUE(kind,name)
);
CREATE TABLE media_members (
  group_id TEXT NOT NULL REFERENCES media_groups(id) ON DELETE CASCADE,
  asset_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
  position INTEGER NOT NULL,
  PRIMARY KEY(group_id,asset_id)
);
CREATE TABLE media_approvals (
  id TEXT PRIMARY KEY NOT NULL,
  asset_id TEXT NOT NULL UNIQUE REFERENCES media_assets(id) ON DELETE RESTRICT,
  render_id TEXT NOT NULL,
  alt TEXT NOT NULL,
  caption TEXT NOT NULL,
  focal TEXT NOT NULL
);
CREATE TABLE media_published_usage (
  page_id TEXT NOT NULL,
  slot_id TEXT NOT NULL,
  approval_id TEXT NOT NULL REFERENCES media_approvals(id) ON DELETE CASCADE,
  PRIMARY KEY(page_id,slot_id)
);
CREATE INDEX media_usage_approval ON media_published_usage(approval_id);
CREATE INDEX media_collection_order ON media_members(group_id,position);
CREATE TABLE media_write_guard (
  ok INTEGER NOT NULL CONSTRAINT media_revision_conflict CHECK(ok=1)
);
CREATE TABLE media_derivative_cleanup (
  approval_id TEXT PRIMARY KEY NOT NULL,
  asset_id TEXT NOT NULL REFERENCES media_assets(id)
);
