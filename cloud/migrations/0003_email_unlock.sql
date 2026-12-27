-- Additive only. Existing accounts keep their key and their original notebook.
CREATE TABLE email_keys (
  account TEXT PRIMARY KEY REFERENCES vaults(account),
  wrapped TEXT NOT NULL
);
CREATE TABLE email_access (
  device_hash TEXT PRIMARY KEY,
  account TEXT NOT NULL,
  approved INTEGER NOT NULL DEFAULT 0,
  expires INTEGER NOT NULL
);
CREATE INDEX email_access_expiry ON email_access(expires);
