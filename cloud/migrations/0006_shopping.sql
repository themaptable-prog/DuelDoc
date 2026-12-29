-- A shopper is a viewer to legacy Workers. New Workers enforce the allowed trip changes.
ALTER TABLE share_members ADD COLUMN shopper INTEGER NOT NULL DEFAULT 0 CHECK(shopper IN (0,1));
