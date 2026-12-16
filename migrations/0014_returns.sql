CREATE TABLE IF NOT EXISTS order_deliveries (
 order_id TEXT PRIMARY KEY REFERENCES orders(id),
 delivered_at INTEGER NOT NULL
);
CREATE TRIGGER IF NOT EXISTS record_order_delivery AFTER UPDATE OF status ON orders WHEN NEW.status='delivered' AND OLD.status!='delivered' BEGIN
 INSERT OR IGNORE INTO order_deliveries(order_id,delivered_at) VALUES(NEW.id,CAST(strftime('%s','now') AS INTEGER));
END;
CREATE TABLE IF NOT EXISTS return_requests (
 id TEXT PRIMARY KEY,
 order_id TEXT NOT NULL REFERENCES orders(id),
 line_index INTEGER NOT NULL CHECK(line_index>=0),
 qty INTEGER NOT NULL CHECK(qty>0),
 kind TEXT NOT NULL CHECK(kind IN ('return','exchange')),
 reason TEXT NOT NULL CHECK(reason IN ('fit','changed_mind','defective','wrong_item','late_delivery','other')),
 note TEXT NOT NULL DEFAULT '' CHECK(length(note)<=500),
 replacement_size TEXT NOT NULL DEFAULT '' CHECK(length(replacement_size)<=12),
 eligibility TEXT NOT NULL CHECK(eligibility IN ('within_window','exception_review','unrecorded_delivery')),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','received','rejected','withdrawn','exchanged','refunded_test')),
 item_value INTEGER NOT NULL CHECK(item_value>=0),
 demo_bank INTEGER NOT NULL DEFAULT 0 CHECK(demo_bank IN (0,1)),
 response TEXT NOT NULL DEFAULT '' CHECK(length(response)<=1000),
 created INTEGER NOT NULL,
 updated INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS return_requests_order ON return_requests(order_id,line_index);
CREATE INDEX IF NOT EXISTS return_requests_queue ON return_requests(status,created);
