// Additive schema updates after 0006. Every statement is safe to run more than once.
// The same SQL is mirrored in migrations/; the admin "Apply database update" button runs these.
export const UPDATES={
'0005_samples':[
`CREATE TABLE IF NOT EXISTS product_meta(product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,group_id TEXT NOT NULL DEFAULT '',colour_name TEXT NOT NULL DEFAULT '',credit TEXT NOT NULL DEFAULT '',credit_url TEXT NOT NULL DEFAULT '')`
 ],
'0007_campaign_studio':[
`CREATE TABLE IF NOT EXISTS campaign_content(id INTEGER PRIMARY KEY CHECK(id=1),draft TEXT NOT NULL CHECK(json_valid(draft)),published TEXT CHECK(published IS NULL OR json_valid(published)),updated INTEGER NOT NULL DEFAULT 0)`,
`UPDATE settings SET value='FORM FOUR' WHERE key='brand' AND upper(trim(value)) IN ('MAISON VERREL','FORM / FOUR','FORM/FOUR')`
 ],
'0008_storefront_scenes':[
`CREATE TABLE IF NOT EXISTS scene_content (
  id INTEGER PRIMARY KEY CHECK(id=1),
  draft TEXT NOT NULL CHECK(json_valid(draft)),
  published TEXT CHECK(published IS NULL OR json_valid(published)),
  updated INTEGER NOT NULL DEFAULT 0
)`,
`CREATE TABLE IF NOT EXISTS scene_media (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK(kind IN ('cutout','model','editorial')),
  type TEXT NOT NULL CHECK(type IN ('image/jpeg','image/png','image/webp')),
  created INTEGER NOT NULL,
  deleting INTEGER NOT NULL DEFAULT 0 CHECK(deleting IN (0,1))
)`,
`CREATE INDEX IF NOT EXISTS scene_media_created ON scene_media(created)`
],
'0009_ai_studio':[
`CREATE TABLE IF NOT EXISTS studio_models (gender TEXT PRIMARY KEY CHECK(gender IN ('male','female')), asset TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS studio_products (
  product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  gender TEXT NOT NULL DEFAULT '' CHECK(gender IN ('','male','female')),
  category TEXT NOT NULL DEFAULT '' CHECK(category IN ('','upper','lower','full','footwear')),
  job TEXT, status TEXT NOT NULL DEFAULT 'idle' CHECK(status IN ('idle','queued','processing','review','failed','approved')),
  source TEXT, reference TEXT, job_gender TEXT, job_category TEXT, product_version INTEGER,
  lease TEXT, expires INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0,
  candidate TEXT, error TEXT, updated INTEGER NOT NULL DEFAULT 0,
  approved TEXT UNIQUE, approved_source TEXT
)`,
`CREATE INDEX IF NOT EXISTS studio_queue ON studio_products(status,updated)`
],
'0010_ai_studio_jobs':[
`CREATE TABLE IF NOT EXISTS studio_job_details (
  job TEXT PRIMARY KEY,
  resolution TEXT NOT NULL DEFAULT '384x576' CHECK(resolution IN ('384x576','512x768','768x1152')),
  seed INTEGER NOT NULL CHECK(seed BETWEEN 0 AND 2147483647),
  started_at INTEGER,
  duration_ms INTEGER,
  stage TEXT NOT NULL DEFAULT 'queued' CHECK(stage IN ('queued','preparing','rendering','complete','failed'))
)`,
`CREATE INDEX IF NOT EXISTS studio_job_stage ON studio_job_details(stage)`
],
'0011_admin_session_activity':[
`CREATE TABLE IF NOT EXISTS admin_session_activity (token TEXT PRIMARY KEY REFERENCES sessions(token) ON DELETE CASCADE,last_seen INTEGER NOT NULL)`
],
'0012_privacy_requests':[
`CREATE TABLE IF NOT EXISTS privacy_requests (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES users(id),
 kind TEXT NOT NULL CHECK(kind IN ('access','correction','erasure','grievance')),
 note TEXT NOT NULL DEFAULT '' CHECK(length(note)<=500),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','responded','withdrawn')),
 response TEXT NOT NULL DEFAULT '' CHECK(length(response)<=1000),
 created INTEGER NOT NULL,
 updated INTEGER NOT NULL
)`,
`CREATE UNIQUE INDEX IF NOT EXISTS privacy_one_pending ON privacy_requests(user_id,kind) WHERE status='pending'`,
`CREATE INDEX IF NOT EXISTS privacy_requests_user ON privacy_requests(user_id,created)`,
`CREATE INDEX IF NOT EXISTS privacy_requests_queue ON privacy_requests(status,created)`
],
'0013_delivery_coverage':[
`CREATE TABLE IF NOT EXISTS delivery_states (
 state TEXT PRIMARY KEY,
 mode TEXT NOT NULL CHECK(mode IN ('all','selected'))
)`,
`CREATE TABLE IF NOT EXISTS delivery_pins (
 state TEXT NOT NULL REFERENCES delivery_states(state) ON DELETE CASCADE,
 pin TEXT NOT NULL CHECK(length(pin)=6 AND pin NOT GLOB '*[^0-9]*'),
 allowed INTEGER NOT NULL CHECK(allowed IN (0,1)),
 PRIMARY KEY(state,pin)
)`
],
'0014_returns':[
`CREATE TABLE IF NOT EXISTS order_deliveries (
 order_id TEXT PRIMARY KEY REFERENCES orders(id),
 delivered_at INTEGER NOT NULL
)`,
`CREATE TRIGGER IF NOT EXISTS record_order_delivery AFTER UPDATE OF status ON orders WHEN NEW.status='delivered' AND OLD.status!='delivered' BEGIN
 INSERT OR IGNORE INTO order_deliveries(order_id,delivered_at) VALUES(NEW.id,CAST(strftime('%s','now') AS INTEGER));
END`,
`CREATE TABLE IF NOT EXISTS return_requests (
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
)`,
`CREATE INDEX IF NOT EXISTS return_requests_order ON return_requests(order_id,line_index)`,
`CREATE INDEX IF NOT EXISTS return_requests_queue ON return_requests(status,created)`
]
};
export const REQUIRED=['product_meta','campaign_content','scene_content','scene_media','studio_models','studio_products','studio_job_details','admin_session_activity','privacy_requests','delivery_states','delivery_pins','order_deliveries','return_requests'];
