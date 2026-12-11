CREATE TABLE IF NOT EXISTS couple_photos (scene TEXT PRIMARY KEY, image TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tryon_previews (product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE, scene TEXT NOT NULL, side INTEGER NOT NULL CHECK(side IN (0,1)), product_image TEXT NOT NULL, base_image TEXT NOT NULL, image TEXT NOT NULL, PRIMARY KEY(product_id,scene,side));
