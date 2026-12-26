CREATE TABLE requests (
  device_hash TEXT PRIMARY KEY, approval_hash TEXT NOT NULL UNIQUE,
  account TEXT NOT NULL, code TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX requests_expiry ON requests(expires);
CREATE TABLE sessions (device_hash TEXT PRIMARY KEY, account TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX sessions_expiry ON sessions(expires);
CREATE TABLE limits (bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX limits_expiry ON limits(expires);
CREATE TABLE vaults (account TEXT PRIMARY KEY, proof TEXT NOT NULL);
CREATE TABLE notes (
  account TEXT NOT NULL REFERENCES vaults(account), id TEXT NOT NULL,
  rev INTEGER NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, updated INTEGER NOT NULL,
  PRIMARY KEY(account,id)
);
