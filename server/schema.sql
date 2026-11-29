CREATE TABLE nodes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  x REAL NOT NULL CHECK (x BETWEEN 0 AND 100),
  y REAL NOT NULL CHECK (y BETWEEN 0 AND 100),
  state TEXT NOT NULL CHECK (state IN ('online', 'standby', 'offline')),
  description TEXT NOT NULL,
  sort_order INTEGER NOT NULL UNIQUE
) STRICT;

CREATE TABLE network (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  hub_id TEXT NOT NULL REFERENCES nodes (id)
) STRICT;

CREATE TABLE links (
  id INTEGER PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES nodes (id) ON DELETE CASCADE,
  target_id TEXT NOT NULL REFERENCES nodes (id) ON DELETE CASCADE,
  CHECK (source_id <> target_id)
) STRICT;

CREATE UNIQUE INDEX links_pair ON links (min(source_id, target_id), max(source_id, target_id));

CREATE TABLE sector_items (
  id INTEGER PRIMARY KEY,
  node_id TEXT NOT NULL REFERENCES nodes (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  UNIQUE (node_id, name)
) STRICT;
