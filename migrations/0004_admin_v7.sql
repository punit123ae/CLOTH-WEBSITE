-- Additive only: gallery images, lookbook hotspots, product ordering and extra branding settings.
CREATE TABLE IF NOT EXISTS product_extras(product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,images TEXT NOT NULL DEFAULT '[]',hotspots TEXT NOT NULL DEFAULT '[]',position INTEGER);
INSERT OR IGNORE INTO settings VALUES('ticker',''),('hero_kicker',''),('hero_cta',''),('closing_title',''),('footer_note',''),('support_email',''),('support_phone',''),('support_hours','');
