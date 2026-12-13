CREATE TABLE IF NOT EXISTS studio_job_details (
  job TEXT PRIMARY KEY,
  resolution TEXT NOT NULL DEFAULT '384x576' CHECK(resolution IN ('384x576','512x768','768x1152')),
  seed INTEGER NOT NULL CHECK(seed BETWEEN 0 AND 2147483647),
  started_at INTEGER,
  duration_ms INTEGER,
  stage TEXT NOT NULL DEFAULT 'queued' CHECK(stage IN ('queued','preparing','rendering','complete','failed'))
);
CREATE INDEX IF NOT EXISTS studio_job_stage ON studio_job_details(stage);
