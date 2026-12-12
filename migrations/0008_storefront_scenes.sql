-- Storefront scenes are independent of the campaign homepage and original product media.
CREATE TABLE IF NOT EXISTS scene_content (
  id INTEGER PRIMARY KEY CHECK(id=1),
  draft TEXT NOT NULL CHECK(json_valid(draft)),
  published TEXT CHECK(published IS NULL OR json_valid(published)),
  updated INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS scene_media (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK(kind IN ('cutout','model','editorial')),
  type TEXT NOT NULL CHECK(type IN ('image/jpeg','image/png','image/webp')),
  created INTEGER NOT NULL,
  deleting INTEGER NOT NULL DEFAULT 0 CHECK(deleting IN (0,1))
);

CREATE INDEX IF NOT EXISTS scene_media_created ON scene_media(created);
