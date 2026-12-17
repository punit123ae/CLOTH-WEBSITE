-- Additive: in-site customer notifications generated only by real order, shipment and return events.
-- No history is back-filled and nothing is sent outside the website.
CREATE TABLE notifications (
 id INTEGER PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES users(id),
 kind TEXT NOT NULL CHECK(kind IN ('order','shipment','return','exchange')),
 ref TEXT NOT NULL DEFAULT '',
 title TEXT NOT NULL,
 body TEXT NOT NULL DEFAULT '',
 created INTEGER NOT NULL,
 read_at INTEGER
);
CREATE INDEX notifications_user ON notifications(user_id,id DESC);
CREATE TRIGGER notify_order_event AFTER INSERT ON order_events BEGIN
 INSERT INTO notifications(user_id,kind,ref,title,body,created)
 SELECT o.user_id,CASE NEW.leg WHEN 'order' THEN 'order' ELSE 'shipment' END,NEW.order_id,
  CASE NEW.leg||':'||NEW.stage
   WHEN 'order:placed' THEN 'Order placed' WHEN 'order:confirmed' THEN 'Order confirmed' WHEN 'order:packed' THEN 'Order packed'
   WHEN 'order:shipped' THEN 'Order shipped' WHEN 'order:out_for_delivery' THEN 'Out for delivery' WHEN 'order:delivered' THEN 'Order delivered'
   WHEN 'order:cancelled' THEN 'Order cancelled' WHEN 'order:returned' THEN 'Order returned'
   WHEN 'pickup:scheduled' THEN 'Return pickup scheduled' WHEN 'pickup:picked_up' THEN 'Return picked up' WHEN 'pickup:delivered' THEN 'Return reached the store'
   WHEN 'replacement:packed' THEN 'Replacement packed' WHEN 'replacement:shipped' THEN 'Replacement shipped'
   WHEN 'replacement:out_for_delivery' THEN 'Replacement out for delivery' WHEN 'replacement:delivered' THEN 'Replacement delivered'
   ELSE 'Order update' END,
  'Order '||substr(o.id,1,8),CAST(strftime('%s','now') AS INTEGER)
 FROM orders o WHERE o.id=NEW.order_id;
END;
CREATE TRIGGER notify_shipment_new AFTER INSERT ON shipments BEGIN
 INSERT INTO notifications(user_id,kind,ref,title,body,created)
 SELECT o.user_id,'shipment',NEW.order_id,'Tracking details added',NEW.courier||' · '||NEW.number,CAST(strftime('%s','now') AS INTEGER) FROM orders o WHERE o.id=NEW.order_id;
END;
CREATE TRIGGER notify_shipment_change AFTER UPDATE OF courier,number ON shipments WHEN OLD.courier IS NOT NEW.courier OR OLD.number IS NOT NEW.number BEGIN
 INSERT INTO notifications(user_id,kind,ref,title,body,created)
 SELECT o.user_id,'shipment',NEW.order_id,'Tracking details updated',NEW.courier||' · '||NEW.number,CAST(strftime('%s','now') AS INTEGER) FROM orders o WHERE o.id=NEW.order_id;
END;
CREATE TRIGGER notify_return_new AFTER INSERT ON return_requests BEGIN
 INSERT INTO notifications(user_id,kind,ref,title,body,created)
 SELECT o.user_id,NEW.kind,NEW.order_id,CASE NEW.kind WHEN 'return' THEN 'Return request received' ELSE 'Exchange request received' END,'Order '||substr(o.id,1,8)||' · waiting for store review',NEW.created FROM orders o WHERE o.id=NEW.order_id;
END;
CREATE TRIGGER notify_return_status AFTER UPDATE OF status ON return_requests WHEN OLD.status!=NEW.status AND NEW.status!='withdrawn' BEGIN
 INSERT INTO notifications(user_id,kind,ref,title,body,created)
 SELECT o.user_id,NEW.kind,NEW.order_id,
  CASE NEW.status WHEN 'approved' THEN 'Request approved' WHEN 'rejected' THEN 'Request declined' WHEN 'received' THEN 'Item received by the store'
   WHEN 'refunded_test' THEN 'Test refund recorded' WHEN 'exchanged' THEN 'Exchange completed' ELSE 'Request updated' END,
  'Order '||substr(o.id,1,8)||CASE WHEN NEW.response!='' THEN ' · '||NEW.response ELSE '' END,NEW.updated FROM orders o WHERE o.id=NEW.order_id;
END;
