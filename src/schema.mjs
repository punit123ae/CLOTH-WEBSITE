// Additive schema updates after 0006. Every statement is safe to run more than once.
// The same SQL is mirrored in migrations/; the admin "Apply database update" button runs these.
export const UPDATES={
'0005_samples':[
`CREATE TABLE IF NOT EXISTS product_meta(product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,group_id TEXT NOT NULL DEFAULT '',colour_name TEXT NOT NULL DEFAULT '',credit TEXT NOT NULL DEFAULT '',credit_url TEXT NOT NULL DEFAULT '')`
 ],
'0007_campaign_studio':[
`CREATE TABLE IF NOT EXISTS campaign_content(id INTEGER PRIMARY KEY CHECK(id=1),draft TEXT NOT NULL CHECK(json_valid(draft)),published TEXT CHECK(published IS NULL OR json_valid(published)),updated INTEGER NOT NULL DEFAULT 0)`,
`UPDATE settings SET value='FORM FOUR' WHERE key='brand' AND upper(trim(value)) IN ('MAISON VERREL','FORM / FOUR','FORM/FOUR')`
 ]
};
export const REQUIRED=['product_meta','campaign_content'];
