-- Additive: new tables and triggers. order_guard is replaced (no data change). Requires 0015-0017.
CREATE TABLE profiles(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', verified INTEGER NOT NULL DEFAULT 0);
CREATE TABLE addresses(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, data TEXT NOT NULL CHECK(json_valid(data)), created INTEGER NOT NULL);
CREATE INDEX addresses_user ON addresses(user_id,created);
CREATE TABLE guest_recovery(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, hash TEXT NOT NULL UNIQUE, expires INTEGER NOT NULL);
CREATE TABLE auth_tokens(hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK(kind IN ('verify','reset')), expires INTEGER NOT NULL);
CREATE TABLE discounts(id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, kind TEXT NOT NULL CHECK(kind IN ('fixed','percent')), value INTEGER NOT NULL CHECK(value>0), min_subtotal INTEGER NOT NULL DEFAULT 0, product_ids TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(product_ids)), expires INTEGER, max_uses INTEGER CHECK(max_uses>0), per_user INTEGER NOT NULL DEFAULT 1 CHECK(per_user>0), active INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL);
CREATE TABLE discount_redemptions(order_id TEXT PRIMARY KEY REFERENCES orders(id), discount_id TEXT NOT NULL REFERENCES discounts(id), user_id TEXT NOT NULL, amount INTEGER NOT NULL, released INTEGER NOT NULL DEFAULT 0);
CREATE INDEX redemptions_discount ON discount_redemptions(discount_id,released);
CREATE TABLE restocks(return_id TEXT PRIMARY KEY REFERENCES return_requests(id), at INTEGER NOT NULL);
CREATE TABLE product_info(product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE, fit TEXT NOT NULL DEFAULT '', size_guide TEXT NOT NULL DEFAULT '', care TEXT NOT NULL DEFAULT '');

DROP TRIGGER IF EXISTS order_guard;
CREATE TRIGGER order_guard BEFORE INSERT ON orders BEGIN
 SELECT CASE WHEN (SELECT value FROM settings WHERE key='checkout') IS NOT 'cod' THEN RAISE(ABORT,'checkout_disabled') END;
 SELECT CASE WHEN NEW.currency IS NOT (SELECT value FROM settings WHERE key='currency') OR NEW.shipping IS NOT COALESCE(json_extract(NEW.charges,'$.delivery')+json_extract(NEW.charges,'$.cod'),CAST((SELECT value FROM settings WHERE key='shipping_fee') AS INTEGER)) THEN RAISE(ABORT,'price_changed') END;
 SELECT CASE WHEN EXISTS (SELECT 1 FROM json_each(NEW.items) i LEFT JOIN products p ON p.id=json_extract(i.value,'$.id') WHERE p.id IS NULL OR p.active!=1 OR p.price!=json_extract(i.value,'$.price') OR COALESCE((SELECT CAST(s.value AS INTEGER) FROM json_each(p.stock) s WHERE s.key=json_extract(i.value,'$.size')),0)<json_extract(i.value,'$.qty')) THEN RAISE(ABORT,'stock_or_price_changed') END;
 SELECT CASE WHEN NEW.total != NEW.shipping - COALESCE(json_extract(NEW.charges,'$.discount'),0) + (SELECT sum(json_extract(value,'$.price')*json_extract(value,'$.qty')) FROM json_each(NEW.items)) THEN RAISE(ABORT,'price_changed') END;
 SELECT CASE WHEN json_extract(NEW.charges,'$.discount_id') IS NULL AND COALESCE(json_extract(NEW.charges,'$.discount'),0)!=0 THEN RAISE(ABORT,'discount_invalid') END;
 SELECT CASE WHEN json_extract(NEW.charges,'$.discount_id') IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM discounts d WHERE d.id=json_extract(NEW.charges,'$.discount_id') AND d.active=1
   AND (d.expires IS NULL OR d.expires>NEW.created)
   AND d.min_subtotal<=(SELECT sum(json_extract(value,'$.price')*json_extract(value,'$.qty')) FROM json_each(NEW.items))
   AND (d.max_uses IS NULL OR (SELECT count(*) FROM discount_redemptions r WHERE r.discount_id=d.id AND r.released=0)<d.max_uses)
   AND (SELECT count(*) FROM discount_redemptions r WHERE r.discount_id=d.id AND r.user_id=NEW.user_id AND r.released=0)<d.per_user
   AND json_extract(NEW.charges,'$.discount')>0
   AND json_extract(NEW.charges,'$.discount')=(SELECT CASE d.kind WHEN 'percent' THEN e.n*d.value/100 ELSE min(d.value,e.n) END FROM (SELECT COALESCE(sum(json_extract(i.value,'$.price')*json_extract(i.value,'$.qty')),0) AS n FROM json_each(NEW.items) i WHERE d.product_ids='[]' OR json_extract(i.value,'$.id') IN (SELECT value FROM json_each(d.product_ids))) e)
 ) THEN RAISE(ABORT,'discount_invalid') END;
END;
CREATE TRIGGER redeem_discount AFTER INSERT ON orders WHEN json_extract(NEW.charges,'$.discount_id') IS NOT NULL BEGIN
 INSERT INTO discount_redemptions(order_id,discount_id,user_id,amount) VALUES(NEW.id,json_extract(NEW.charges,'$.discount_id'),NEW.user_id,json_extract(NEW.charges,'$.discount'));
END;
CREATE TRIGGER release_discount AFTER UPDATE OF status ON orders WHEN NEW.status='cancelled' BEGIN
 UPDATE discount_redemptions SET released=1 WHERE order_id=NEW.id;
END;

-- An approved exchange holds its replacement size so it cannot be sold twice.
CREATE TRIGGER exchange_guard BEFORE UPDATE OF status ON return_requests WHEN NEW.kind='exchange' AND NEW.status='approved' AND OLD.status='pending' BEGIN
 SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM orders o JOIN products p ON p.id=json_extract(o.items,'$['||NEW.line_index||'].id'), json_each(p.stock) s WHERE o.id=NEW.order_id AND s.key=NEW.replacement_size AND CAST(s.value AS INTEGER)>=NEW.qty) THEN RAISE(ABORT,'replacement_unavailable') END;
END;
CREATE TRIGGER exchange_reserve AFTER UPDATE OF status ON return_requests WHEN NEW.kind='exchange' AND NEW.status='approved' AND OLD.status='pending' BEGIN
 UPDATE products SET stock=json_set(stock,'$."'||NEW.replacement_size||'"',(SELECT CAST(value AS INTEGER)-NEW.qty FROM json_each(products.stock) WHERE key=NEW.replacement_size)),version=version+1
 WHERE id=(SELECT json_extract(items,'$['||NEW.line_index||'].id') FROM orders WHERE id=NEW.order_id);
END;
-- Returned goods go back on sale only when the owner says so, once per request.
CREATE TRIGGER restock_guard BEFORE INSERT ON restocks BEGIN
 SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM return_requests r JOIN orders o ON o.id=r.order_id JOIN products p ON p.id=json_extract(o.items,'$['||r.line_index||'].id') WHERE r.id=NEW.return_id AND r.status IN ('received','refunded_test','exchanged')) THEN RAISE(ABORT,'restock_not_allowed') END;
END;
CREATE TRIGGER restock_apply AFTER INSERT ON restocks BEGIN
 UPDATE products SET stock=(SELECT json_set(products.stock,'$."'||x.size||'"',COALESCE((SELECT CAST(value AS INTEGER) FROM json_each(products.stock) WHERE key=x.size),0)+x.qty) FROM (SELECT json_extract(o.items,'$['||r.line_index||'].size') AS size,r.qty AS qty FROM return_requests r JOIN orders o ON o.id=r.order_id WHERE r.id=NEW.return_id) x),version=version+1
 WHERE id=(SELECT json_extract(o.items,'$['||r.line_index||'].id') FROM return_requests r JOIN orders o ON o.id=r.order_id WHERE r.id=NEW.return_id);
END;
