-- Ready-to-use photos retain immutable versions referenced by drafts and published pages.
CREATE TABLE media_approvals_next (
  id TEXT PRIMARY KEY NOT NULL,
  asset_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
  render_id TEXT NOT NULL,
  alt TEXT NOT NULL,
  caption TEXT NOT NULL,
  focal TEXT NOT NULL,
  UNIQUE(asset_id,render_id,alt,caption,focal)
);
INSERT INTO media_approvals_next SELECT * FROM media_approvals;
CREATE TABLE media_published_usage_next (
  page_id TEXT NOT NULL,
  slot_id TEXT NOT NULL,
  approval_id TEXT NOT NULL REFERENCES media_approvals_next(id) ON DELETE CASCADE,
  PRIMARY KEY(page_id,slot_id)
);
INSERT INTO media_published_usage_next SELECT * FROM media_published_usage;
DROP TABLE media_published_usage;
DROP TABLE media_approvals;
ALTER TABLE media_approvals_next RENAME TO media_approvals;
ALTER TABLE media_published_usage_next RENAME TO media_published_usage;
CREATE INDEX media_usage_approval ON media_published_usage(approval_id);
CREATE INDEX media_approval_asset ON media_approvals(asset_id);
