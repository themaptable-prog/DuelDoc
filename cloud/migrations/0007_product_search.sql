-- No notebook, note, item, store or branch IDs. Only a temporary, sealed search batch.
CREATE TABLE IF NOT EXISTS product_jobs (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, payload TEXT NOT NULL,
 position INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL,
 phase TEXT NOT NULL DEFAULT 'queued', ready INTEGER NOT NULL,
 expires INTEGER NOT NULL, lease TEXT
);
CREATE INDEX IF NOT EXISTS product_jobs_ready ON product_jobs(phase,ready);
CREATE INDEX IF NOT EXISTS product_jobs_user ON product_jobs(owner,phase);
CREATE INDEX IF NOT EXISTS product_jobs_expiry ON product_jobs(expires);
