CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,salt TEXT NOT NULL,pw TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('admin','customer')));
CREATE UNIQUE INDEX single_owner ON users(role) WHERE role='admin';
CREATE TABLE sessions(token TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),csrf TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE INDEX sessions_expiry ON sessions(expires);
CREATE TABLE rates(key TEXT PRIMARY KEY,count INTEGER NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE media(id TEXT PRIMARY KEY,type TEXT NOT NULL);
CREATE TABLE products(id TEXT PRIMARY KEY,name TEXT NOT NULL,collection TEXT NOT NULL,description TEXT NOT NULL,price INTEGER NOT NULL CHECK(price>=0),color TEXT NOT NULL,image TEXT NOT NULL,kind TEXT NOT NULL,stock TEXT NOT NULL CHECK(json_valid(stock)),active INTEGER NOT NULL,version INTEGER NOT NULL DEFAULT 1);
CREATE TABLE orders(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),items TEXT NOT NULL,total INTEGER NOT NULL,currency TEXT NOT NULL,created INTEGER NOT NULL,request_id TEXT NOT NULL,status TEXT NOT NULL,address TEXT NOT NULL,shipping INTEGER NOT NULL DEFAULT 0,payment_status TEXT NOT NULL DEFAULT 'unpaid',UNIQUE(user_id,request_id));
CREATE INDEX orders_user ON orders(user_id,created);
CREATE TRIGGER order_guard BEFORE INSERT ON orders BEGIN
 SELECT CASE WHEN (SELECT value FROM settings WHERE key='checkout') IS NOT 'cod' THEN RAISE(ABORT,'checkout_disabled') END;
 SELECT CASE WHEN NEW.currency IS NOT (SELECT value FROM settings WHERE key='currency') OR NEW.shipping IS NOT CAST((SELECT value FROM settings WHERE key='shipping_fee') AS INTEGER) THEN RAISE(ABORT,'price_changed') END;
 SELECT CASE WHEN EXISTS (SELECT 1 FROM json_each(NEW.items) i LEFT JOIN products p ON p.id=json_extract(i.value,'$.id') WHERE p.id IS NULL OR p.active!=1 OR p.price!=json_extract(i.value,'$.price') OR COALESCE((SELECT CAST(s.value AS INTEGER) FROM json_each(p.stock) s WHERE s.key=json_extract(i.value,'$.size')),0)<json_extract(i.value,'$.qty')) THEN RAISE(ABORT,'stock_or_price_changed') END;
 SELECT CASE WHEN NEW.total != NEW.shipping+(SELECT sum(json_extract(value,'$.price')*json_extract(value,'$.qty')) FROM json_each(NEW.items)) THEN RAISE(ABORT,'price_changed') END;
END;
CREATE TRIGGER reserve_stock AFTER INSERT ON orders BEGIN
 UPDATE products SET stock=(SELECT json_group_object(s.key,CAST(s.value AS INTEGER)-COALESCE((SELECT sum(json_extract(i.value,'$.qty')) FROM json_each(NEW.items) i WHERE json_extract(i.value,'$.id')=products.id AND json_extract(i.value,'$.size')=s.key),0)) FROM json_each(products.stock) s),version=version+1 WHERE id IN (SELECT json_extract(value,'$.id') FROM json_each(NEW.items));
END;
CREATE TRIGGER transition_guard BEFORE UPDATE OF status ON orders WHEN NOT ((OLD.status='placed' AND NEW.status IN ('processing','cancelled')) OR (OLD.status='processing' AND NEW.status IN ('shipped','cancelled')) OR (OLD.status='shipped' AND NEW.status='delivered')) BEGIN SELECT RAISE(ABORT,'invalid_transition'); END;
CREATE TRIGGER return_stock AFTER UPDATE OF status ON orders WHEN NEW.status='cancelled' BEGIN
 UPDATE products SET stock=(SELECT json_group_object(size,qty) FROM (SELECT s.key AS size, CAST(s.value AS INTEGER)+COALESCE((SELECT sum(json_extract(i.value,'$.qty')) FROM json_each(NEW.items) i WHERE json_extract(i.value,'$.id')=products.id AND json_extract(i.value,'$.size')=s.key),0) AS qty FROM json_each(products.stock) s UNION ALL SELECT json_extract(i.value,'$.size'),json_extract(i.value,'$.qty') FROM json_each(NEW.items) i WHERE json_extract(i.value,'$.id')=products.id AND NOT EXISTS (SELECT 1 FROM json_each(products.stock) s WHERE s.key=json_extract(i.value,'$.size')))),version=version+1 WHERE id IN (SELECT json_extract(value,'$.id') FROM json_each(NEW.items));
END;
