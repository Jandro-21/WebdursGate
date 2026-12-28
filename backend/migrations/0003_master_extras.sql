-- Migración 0003: extras de máster (niebla de guerra, biblioteca, notas privadas)

PRAGMA foreign_keys = ON;

-- Niebla de guerra: zonas ocultas revelables por escena
CREATE TABLE IF NOT EXISTS fog_of_war (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  game_id TEXT NOT NULL,
  scene_id TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT 'Zona oculta',
  x REAL NOT NULL DEFAULT 0,
  y REAL NOT NULL DEFAULT 0,
  radius REAL NOT NULL DEFAULT 60,
  revealed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  FOREIGN KEY (scene_id) REFERENCES scenes(id) ON DELETE CASCADE
);

-- Biblioteca de mapas y tokens reutilizables
CREATE TABLE IF NOT EXISTS library (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  owner_id TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'map', -- 'map' | 'token'
  name TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]', -- JSON array de strings
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Notas privadas del máster por partida
CREATE TABLE IF NOT EXISTS master_notes (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  game_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_fog_scene ON fog_of_war(scene_id);
CREATE INDEX IF NOT EXISTS idx_library_owner ON library(owner_id);
CREATE INDEX IF NOT EXISTS idx_master_notes_game ON master_notes(game_id);