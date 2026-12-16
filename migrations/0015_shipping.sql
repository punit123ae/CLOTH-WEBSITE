-- Additive. Blank state+pin is the nationwide rule; NULL inherits the broader rule.
CREATE TABLE IF NOT EXISTS shipping_rules (
 state TEXT NOT NULL DEFAULT '', pin TEXT NOT NULL DEFAULT '',
 fee INTEGER CHECK(fee>=0), cod_fee INTEGER CHECK(cod_fee>=0), free_over INTEGER CHECK(free_over>0),
 eta_min INTEGER CHECK(eta_min BETWEEN 0 AND 60), eta_max INTEGER CHECK(eta_max BETWEEN 0 AND 60),
 PRIMARY KEY(state,pin)
);
ALTER TABLE orders ADD COLUMN charges TEXT;
-- Replaces order_guard (no data change): shipping must match the server's recorded breakdown, else the flat fee.
DROP TRIGGER IF EXISTS order_guard;
CREATE TRIGGER order_guard BEFORE INSERT ON orders BEGIN
 SELECT CASE WHEN (SELECT value FROM settings WHERE key='checkout') IS NOT 'cod' THEN RAISE(ABORT,'checkout_disabled') END;
 SELECT CASE WHEN NEW.currency IS NOT (SELECT value FROM settings WHERE key='currency') OR NEW.shipping IS NOT COALESCE(json_extract(NEW.charges,'$.delivery')+json_extract(NEW.charges,'$.cod'),CAST((SELECT value FROM settings WHERE key='shipping_fee') AS INTEGER)) THEN RAISE(ABORT,'price_changed') END;
 SELECT CASE WHEN EXISTS (SELECT 1 FROM json_each(NEW.items) i LEFT JOIN products p ON p.id=json_extract(i.value,'$.id') WHERE p.id IS NULL OR p.active!=1 OR p.price!=json_extract(i.value,'$.price') OR COALESCE((SELECT CAST(s.value AS INTEGER) FROM json_each(p.stock) s WHERE s.key=json_extract(i.value,'$.size')),0)<json_extract(i.value,'$.qty')) THEN RAISE(ABORT,'stock_or_price_changed') END;
 SELECT CASE WHEN NEW.total != NEW.shipping+(SELECT sum(json_extract(value,'$.price')*json_extract(value,'$.qty')) FROM json_each(NEW.items)) THEN RAISE(ABORT,'price_changed') END;
END;
