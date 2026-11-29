import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const seed = JSON.parse(readFileSync(new URL('../src/data/network.json', import.meta.url), 'utf8'));
const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

export function openNetworkDatabase(databasePath = resolve('.data/amatsushinra.sqlite')) {
  if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true });
  const db = new DatabaseSync(databasePath);

  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE;');
    const { user_version: version } = db.prepare('PRAGMA user_version').get();
    if (version === 0) {
      db.exec(schema);
      const addNode = db.prepare('INSERT INTO nodes (id, name, x, y, state, description, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)');
      const addLink = db.prepare('INSERT INTO links (source_id, target_id) VALUES (?, ?)');
      const addItem = db.prepare('INSERT INTO sector_items (node_id, name, kind) VALUES (?, ?, ?)');
      seed.nodes.forEach(({ id, name, x, y, state, description }, order) => {
        addNode.run(id, name, x, y, state, description, order);
      });
      for (const [source, target] of seed.links) addLink.run(source, target);
      for (const { nodeId, name, kind } of seed.items) addItem.run(nodeId, name, kind);
      db.prepare('INSERT INTO network (id, hub_id) VALUES (1, ?)').run(seed.hubId);
      db.exec('PRAGMA user_version = 1;');
    } else if (version !== 1) {
      throw new Error(`Unsupported network database version: ${version}`);
    }
    db.exec('COMMIT;');
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export function readNetwork(db) {
  return {
    hubId: db.prepare('SELECT hub_id AS hubId FROM network WHERE id = 1').get().hubId,
    nodes: db.prepare('SELECT id, name, x, y, state, description FROM nodes ORDER BY sort_order').all(),
    links: db.prepare('SELECT source_id, target_id FROM links ORDER BY id').all()
      .map(({ source_id, target_id }) => [source_id, target_id]),
    items: db.prepare('SELECT node_id AS nodeId, name, kind FROM sector_items ORDER BY id').all(),
  };
}
