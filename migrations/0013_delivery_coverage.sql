CREATE TABLE IF NOT EXISTS delivery_states (
 state TEXT PRIMARY KEY,
 mode TEXT NOT NULL CHECK(mode IN ('all','selected'))
);
CREATE TABLE IF NOT EXISTS delivery_pins (
 state TEXT NOT NULL REFERENCES delivery_states(state) ON DELETE CASCADE,
 pin TEXT NOT NULL CHECK(length(pin)=6 AND pin NOT GLOB '*[^0-9]*'),
 allowed INTEGER NOT NULL CHECK(allowed IN (0,1)),
 PRIMARY KEY(state,pin)
);
