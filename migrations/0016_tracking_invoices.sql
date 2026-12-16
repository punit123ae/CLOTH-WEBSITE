-- Additive: new tables and triggers only.
CREATE TABLE order_events (id INTEGER PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id), ref TEXT NOT NULL DEFAULT '', leg TEXT NOT NULL DEFAULT 'order' CHECK(leg IN ('order','pickup','replacement')), stage TEXT NOT NULL CHECK(stage IN ('placed','confirmed','packed','shipped','out_for_delivery','delivered','cancelled','returned','scheduled','picked_up')), at INTEGER NOT NULL);
CREATE INDEX order_events_order ON order_events(order_id,id);
CREATE TABLE shipments (order_id TEXT NOT NULL REFERENCES orders(id), ref TEXT NOT NULL DEFAULT '', leg TEXT NOT NULL, courier TEXT NOT NULL, number TEXT NOT NULL, url TEXT NOT NULL DEFAULT '', PRIMARY KEY(order_id,ref,leg));
CREATE TABLE merchant (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);
CREATE TABLE shipping_revision (id INTEGER PRIMARY KEY CHECK(id=1), n INTEGER NOT NULL);
INSERT INTO shipping_revision VALUES(1,0);
CREATE TRIGGER shipping_rev_i AFTER INSERT ON shipping_rules BEGIN UPDATE shipping_revision SET n=n+1; END;
CREATE TRIGGER shipping_rev_u AFTER UPDATE ON shipping_rules BEGIN UPDATE shipping_revision SET n=n+1; END;
CREATE TRIGGER shipping_rev_d AFTER DELETE ON shipping_rules BEGIN UPDATE shipping_revision SET n=n+1; END;
-- Existing orders get their known history only; no timestamps are invented.
INSERT INTO order_events(order_id,stage,at) SELECT id,'placed',created FROM orders;
INSERT INTO order_events(order_id,stage,at) SELECT order_id,'delivered',delivered_at FROM order_deliveries;
CREATE TRIGGER event_placed AFTER INSERT ON orders BEGIN INSERT INTO order_events(order_id,stage,at) VALUES(NEW.id,'placed',NEW.created); END;
CREATE TRIGGER event_status AFTER UPDATE OF status ON orders WHEN OLD.status!=NEW.status BEGIN INSERT INTO order_events(order_id,stage,at) VALUES(NEW.id,CASE NEW.status WHEN 'processing' THEN 'confirmed' ELSE NEW.status END,CAST(strftime('%s','now') AS INTEGER)); END;
