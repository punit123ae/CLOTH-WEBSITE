// Additive schema updates after 0004. Every statement is safe to run more than once.
// The same SQL is mirrored in migrations/; the admin "Apply database update" button runs these.
export const UPDATES={
'0005_samples':[
`CREATE TABLE IF NOT EXISTS product_meta(product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,group_id TEXT NOT NULL DEFAULT '',colour_name TEXT NOT NULL DEFAULT '',credit TEXT NOT NULL DEFAULT '',credit_url TEXT NOT NULL DEFAULT '')`
],
'0006_tryon_previews':[
`CREATE TABLE IF NOT EXISTS couple_photos (scene TEXT PRIMARY KEY, image TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS tryon_previews (product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE, scene TEXT NOT NULL, side INTEGER NOT NULL CHECK(side IN (0,1)), product_image TEXT NOT NULL, base_image TEXT NOT NULL, image TEXT NOT NULL, PRIMARY KEY(product_id,scene,side))`
]};
export const REQUIRED=['product_meta','couple_photos','tryon_previews'];
