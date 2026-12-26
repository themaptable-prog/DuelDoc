CREATE TABLE device_transfers (
  device_hash TEXT PRIMARY KEY,
  account TEXT NOT NULL,
  id TEXT NOT NULL UNIQUE,
  pub TEXT NOT NULL,
  box TEXT,
  expires INTEGER NOT NULL
);
CREATE INDEX transfers_account ON device_transfers(account,expires);
CREATE INDEX transfers_expiry ON device_transfers(expires);
