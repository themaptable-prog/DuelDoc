-- Editor preferences contain no titles or text. Each active tab has one expiring signal.
CREATE TABLE editor_profiles (
 account TEXT PRIMARY KEY, sync INTEGER NOT NULL DEFAULT 1, tabs INTEGER NOT NULL DEFAULT 0,
 presence INTEGER NOT NULL DEFAULT 1, cursors INTEGER NOT NULL DEFAULT 1, rev INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE editor_activity (
 device_hash TEXT NOT NULL, tab TEXT NOT NULL, account TEXT NOT NULL,
 note TEXT NOT NULL, shared INTEGER NOT NULL, rev INTEGER NOT NULL, caret INTEGER,
 editing INTEGER NOT NULL, expires INTEGER NOT NULL, PRIMARY KEY(device_hash,tab)
);
CREATE INDEX editor_self ON editor_activity(account,expires);
CREATE INDEX editor_room ON editor_activity(note,expires) WHERE shared=1;
CREATE INDEX editor_cleanup ON editor_activity(expires);
