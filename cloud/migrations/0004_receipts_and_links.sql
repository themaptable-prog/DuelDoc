-- Only hashed, short-lived sign-in identifiers. No email or notebook key.
CREATE TABLE login_progress (
  device_hash TEXT PRIMARY KEY, approval_hash TEXT UNIQUE NOT NULL,
  owner_hash TEXT NOT NULL, ticket TEXT NOT NULL, stage TEXT NOT NULL,
  retry_until INTEGER, attempts INTEGER NOT NULL DEFAULT 0, expires INTEGER NOT NULL
);
CREATE INDEX progress_expiry ON login_progress(expires);
ALTER TABLE notes ADD COLUMN links TEXT;
