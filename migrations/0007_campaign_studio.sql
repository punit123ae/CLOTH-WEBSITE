-- Campaign drafts stay admin-only; only the published JSON is returned by the public store API.
CREATE TABLE IF NOT EXISTS campaign_content(
  id INTEGER PRIMARY KEY CHECK(id=1),
  draft TEXT NOT NULL CHECK(json_valid(draft)),
  published TEXT CHECK(published IS NULL OR json_valid(published)),
  updated INTEGER NOT NULL DEFAULT 0
);

-- Replace the removed placeholder brand without overwriting intentional custom branding.
UPDATE settings
SET value='FORM FOUR'
WHERE key='brand' AND upper(trim(value)) IN ('MAISON VERREL','FORM / FOUR','FORM/FOUR');
