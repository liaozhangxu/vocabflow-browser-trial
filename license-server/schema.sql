CREATE TABLE IF NOT EXISTS licenses (
 id TEXT PRIMARY KEY,
 code_hash TEXT NOT NULL UNIQUE,
 recovery_hash TEXT NOT NULL,
 device_hash TEXT,
 revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN (0,1)),
 window_start INTEGER NOT NULL DEFAULT 0,
 swaps INTEGER NOT NULL DEFAULT 0,
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL
);
