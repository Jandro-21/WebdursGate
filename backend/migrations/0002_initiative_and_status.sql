-- Migración 0002: iniciativa/turnos y estados alterados en tokens

PRAGMA foreign_keys = ON;

-- Iniciativa / orden de turnos por partida
CREATE TABLE IF NOT EXISTS initiative (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  game_id TEXT NOT NULL,
  token_id TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  initiative_value INTEGER NOT NULL DEFAULT 0,
  turn_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  FOREIGN KEY (token_id) REFERENCES tokens(id) ON DELETE CASCADE,
  UNIQUE (game_id, token_id)
);

-- Estados alterados en tokens (JSON array de strings: 'veneno', 'atontado', etc.)
ALTER TABLE tokens ADD COLUMN status_effects TEXT NOT NULL DEFAULT '[]';

CREATE INDEX IF NOT EXISTS idx_initiative_game ON initiative(game_id, turn_order);