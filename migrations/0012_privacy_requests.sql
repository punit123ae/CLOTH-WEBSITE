CREATE TABLE IF NOT EXISTS privacy_requests (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES users(id),
 kind TEXT NOT NULL CHECK(kind IN ('access','correction','erasure','grievance')),
 note TEXT NOT NULL DEFAULT '' CHECK(length(note)<=500),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','responded','withdrawn')),
 response TEXT NOT NULL DEFAULT '' CHECK(length(response)<=1000),
 created INTEGER NOT NULL,
 updated INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS privacy_one_pending ON privacy_requests(user_id,kind) WHERE status='pending';
CREATE INDEX IF NOT EXISTS privacy_requests_user ON privacy_requests(user_id,created);
CREATE INDEX IF NOT EXISTS privacy_requests_queue ON privacy_requests(status,created);
