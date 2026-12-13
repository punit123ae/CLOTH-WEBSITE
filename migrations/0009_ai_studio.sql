CREATE TABLE IF NOT EXISTS studio_models (gender TEXT PRIMARY KEY CHECK(gender IN ('male','female')), asset TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS studio_products (
  product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  gender TEXT NOT NULL DEFAULT '' CHECK(gender IN ('','male','female')),
  category TEXT NOT NULL DEFAULT '' CHECK(category IN ('','upper','lower','full','footwear')),
  job TEXT, status TEXT NOT NULL DEFAULT 'idle' CHECK(status IN ('idle','queued','processing','review','failed','approved')),
  source TEXT, reference TEXT, job_gender TEXT, job_category TEXT, product_version INTEGER,
  lease TEXT, expires INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0,
  candidate TEXT, error TEXT, updated INTEGER NOT NULL DEFAULT 0,
  approved TEXT UNIQUE, approved_source TEXT
);
CREATE INDEX IF NOT EXISTS studio_queue ON studio_products(status,updated);
