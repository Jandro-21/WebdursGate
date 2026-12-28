-- Esquema inicial D1 (MVP: épicas 0-5)

PRAGMA foreign_keys = ON;

-- Usuarios
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Partidas
CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  name TEXT NOT NULL,
  system TEXT NOT NULL DEFAULT '',
  master_id TEXT NOT NULL,
  invite_code TEXT UNIQUE NOT NULL DEFAULT (lower(hex(randomblob(4)))),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY (master_id) REFERENCES users(id)
);

-- Miembros de partida
CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  game_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'jugador', -- 'master' | 'jugador'
  joined_at INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE (game_id, user_id)
);

-- Escenas por partida
CREATE TABLE IF NOT EXISTS scenes (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  game_id TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT 'Escena 1',
  map_url TEXT,
  grid_size INTEGER NOT NULL DEFAULT 40,
  show_grid INTEGER NOT NULL DEFAULT 1,
  snap INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
);

-- Tokens (minis sobre el tablero)
CREATE TABLE IF NOT EXISTS tokens (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  game_id TEXT NOT NULL,
  scene_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT 'Token',
  image_url TEXT,
  x REAL NOT NULL DEFAULT 0,
  y REAL NOT NULL DEFAULT 0,
  hp INTEGER DEFAULT 0,
  max_hp INTEGER DEFAULT 0,
  mp INTEGER DEFAULT 0,
  max_mp INTEGER DEFAULT 0,
  master_only INTEGER NOT NULL DEFAULT 0,
  sheet_id TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  FOREIGN KEY (scene_id) REFERENCES scenes(id) ON DELETE CASCADE,
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (sheet_id) REFERENCES sheets(id) ON DELETE SET NULL
);

-- Fichas de personaje (atributos clave/valor)
CREATE TABLE IF NOT EXISTS sheets (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  game_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT 'Personaje',
  attributes TEXT NOT NULL DEFAULT '{}', -- JSON clave/valor
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Mensajes y tiradas del chat (mismo hilo)
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  game_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'chat', -- 'chat' | 'roll'
  content TEXT NOT NULL,
  roll_json TEXT, -- JSON de la tirada si type='roll'
  hidden INTEGER NOT NULL DEFAULT 0, -- 1 = tirada oculta del máster
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_messages_game_created ON messages(game_id, created_at);
CREATE INDEX IF NOT EXISTS idx_tokens_scene ON tokens(scene_id);
CREATE INDEX IF NOT EXISTS idx_members_game ON members(game_id);