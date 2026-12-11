-- Safe to run more than once. Mirrors src/schema.mjs.
CREATE TABLE IF NOT EXISTS product_meta(product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,group_id TEXT NOT NULL DEFAULT '',colour_name TEXT NOT NULL DEFAULT '',credit TEXT NOT NULL DEFAULT '',credit_url TEXT NOT NULL DEFAULT '');
