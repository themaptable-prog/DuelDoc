-- Existing private notes stay in notes until their owner explicitly enables sharing.
CREATE TABLE share_profiles (
 account TEXT PRIMARY KEY REFERENCES email_keys(account), handle TEXT NOT NULL UNIQUE,
 name TEXT NOT NULL DEFAULT '', policy TEXT NOT NULL DEFAULT 'known', requests INTEGER NOT NULL DEFAULT 1,
 receive TEXT UNIQUE, until_at INTEGER
);
CREATE TABLE share_rooms (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES share_profiles(account),
 rev INTEGER NOT NULL, epoch INTEGER NOT NULL, serial INTEGER NOT NULL,
 title TEXT NOT NULL, body TEXT NOT NULL, links TEXT, updated INTEGER NOT NULL
);
CREATE TABLE share_members (
 room TEXT NOT NULL REFERENCES share_rooms(id) ON DELETE CASCADE,
 account TEXT NOT NULL REFERENCES share_profiles(account), badge TEXT NOT NULL UNIQUE,
 role TEXT NOT NULL CHECK(role IN ('view','edit','owner')), box TEXT NOT NULL, alias TEXT NOT NULL DEFAULT '',
 since INTEGER NOT NULL, PRIMARY KEY(room,account)
);
CREATE INDEX share_library ON share_members(account,room);
CREATE UNIQUE INDEX share_one_owner ON share_members(room) WHERE role='owner';
CREATE TABLE share_history (
 room TEXT NOT NULL REFERENCES share_rooms(id) ON DELETE CASCADE, rev INTEGER NOT NULL,
 updated INTEGER NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, links TEXT, PRIMARY KEY(room,rev)
);
CREATE TABLE share_former (
 room TEXT NOT NULL REFERENCES share_rooms(id) ON DELETE CASCADE, account TEXT NOT NULL,
 last_request INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(room,account)
);
CREATE INDEX share_former_account ON share_former(account);
CREATE TABLE share_offers (
 id TEXT PRIMARY KEY, room TEXT NOT NULL REFERENCES share_rooms(id) ON DELETE CASCADE,
 sender TEXT NOT NULL, target TEXT, secret TEXT UNIQUE, kind TEXT NOT NULL, role TEXT NOT NULL,
 retain INTEGER NOT NULL DEFAULT 0, expires INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX share_target ON share_offers(target,expires);
CREATE INDEX share_offer_room ON share_offers(room,kind);
CREATE INDEX share_offer_sender ON share_offers(sender,expires);
CREATE INDEX share_offer_expiry ON share_offers(expires);
CREATE TABLE share_blocks (account TEXT NOT NULL, other TEXT NOT NULL, PRIMARY KEY(account,other));
CREATE TABLE share_reports (id TEXT PRIMARY KEY, reporter TEXT NOT NULL, other TEXT NOT NULL, context TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX share_report_expiry ON share_reports(expires);
-- A failed CHECK aborts the surrounding D1 batch, including conditional multi-table updates.
CREATE TABLE share_guard (id INTEGER PRIMARY KEY, ok INTEGER NOT NULL CONSTRAINT share_stale CHECK(ok=1));
