/**
 * Helpers sobre D1 (SQLite). Todas las consultas son parametrizadas.
 */
export type DB = D1Database;

export async function getUserByEmail(db: DB, email: string) {
  return db.prepare('SELECT * FROM users WHERE email = ?').bind(email).first() as Promise<
    | { id: string; email: string; password_hash: string; name: string; avatar_url?: string | null }
    | null
  >;
}

export async function updateUser(db: DB, userId: string, patch: { name?: string; avatar_url?: string | null }) {
  const fields: string[] = [];
  const vals: any[] = [];
  if (patch.name !== undefined) { fields.push('name = ?'); vals.push(patch.name); }
  if (patch.avatar_url !== undefined) { fields.push('avatar_url = ?'); vals.push(patch.avatar_url); }
  if (fields.length === 0) return null;
  vals.push(userId);
  return db
    .prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ? RETURNING id, email, name, avatar_url`)
    .bind(...vals)
    .first() as Promise<{ id: string; email: string; name: string; avatar_url?: string | null } | null>;
}

export async function createUser(db: DB, email: string, passwordHash: string, name: string) {
  return db
    .prepare(
      "INSERT INTO users (id, email, password_hash, name) VALUES (lower(hex(randomblob(16))), ?, ?, ?) RETURNING id, email, name, avatar_url"
    )
    .bind(email, passwordHash, name)
    .first() as Promise<{ id: string; email: string; name: string; avatar_url?: string | null } | null>;
}

export async function createGame(db: DB, name: string, system: string, masterId: string) {
  return db
    .prepare(
      "INSERT INTO games (name, system, master_id) VALUES (?, ?, ?) RETURNING id, name, system, master_id, invite_code, created_at"
    )
    .bind(name, system, masterId)
    .first() as Promise<
      | { id: string; name: string; system: string; master_id: string; invite_code: string; created_at: number }
      | null
    >;
}

export async function addMember(db: DB, gameId: string, userId: string, role = 'jugador') {
  return db
    .prepare(
      "INSERT INTO members (game_id, user_id, role) VALUES (?, ?, ?) RETURNING id, game_id, user_id, role, joined_at"
    )
    .bind(gameId, userId, role)
    .run();
}

export async function listMembers(db: DB, gameId: string) {
  return db
    .prepare(
      "SELECT m.id, m.user_id, m.role, m.joined_at, u.name, u.avatar_url FROM members m JOIN users u ON u.id = m.user_id WHERE m.game_id = ?"
    )
    .bind(gameId)
    .all() as Promise<{ results: any[] }>;
}

export async function getGame(db: DB, gameId: string) {
  return db.prepare('SELECT * FROM games WHERE id = ?').bind(gameId).first() as Promise<any | null>;
}

export async function listGamesForUser(db: DB, userId: string) {
  return db
    .prepare(
      "SELECT g.id, g.name, g.system, g.master_id, g.invite_code, g.created_at, m.role FROM games g JOIN members m ON m.game_id = g.id WHERE m.user_id = ? ORDER BY g.created_at DESC"
    )
    .bind(userId)
    .all() as Promise<{ results: any[] }>;
}

export async function listScenes(db: DB, gameId: string) {
  return db.prepare('SELECT * FROM scenes WHERE game_id = ? ORDER BY is_active DESC, created_at ASC').bind(gameId).all() as Promise<{ results: any[] }>;
}

export async function createScene(db: DB, gameId: string, name: string, mapUrl: string | null) {
  return db
    .prepare(
      "INSERT INTO scenes (game_id, name, map_url, grid_size, show_grid, snap, is_active) VALUES (?, ?, ?, 40, 1, 1, 0) RETURNING *"
    )
    .bind(gameId, name, mapUrl)
    .run();
}

export async function updateScene(db: DB, gameId: string, sceneId: string, requesterId: string, isMaster: boolean, patch: any) {
  const scene = await db.prepare('SELECT * FROM scenes WHERE id = ? AND game_id = ?').bind(sceneId, gameId).first() as any;
  if (!scene) return { error: 'not_found', status: 404 };
  if (!isMaster) return { error: 'no_permission', status: 403 };
  const fields: string[] = [];
  const vals: any[] = [];
  if (patch.name !== undefined) { fields.push('name = ?'); vals.push(patch.name); }
  if (patch.map_url !== undefined) { fields.push('map_url = ?'); vals.push(patch.map_url); }
  if (patch.grid_size !== undefined) { fields.push('grid_size = ?'); vals.push(patch.grid_size); }
  if (patch.show_grid !== undefined) { fields.push('show_grid = ?'); vals.push(patch.show_grid ? 1 : 0); }
  if (patch.snap !== undefined) { fields.push('snap = ?'); vals.push(patch.snap ? 1 : 0); }
  if (fields.length === 0) return scene;
  vals.push(sceneId, gameId);
  return db.prepare(`UPDATE scenes SET ${fields.join(', ')} WHERE id = ? AND game_id = ? RETURNING *`).bind(...vals).first();
}

export async function setActiveScene(db: DB, gameId: string, sceneId: string) {
  await db.prepare('UPDATE scenes SET is_active = 0 WHERE game_id = ?').bind(gameId).run();
  return db.prepare('UPDATE scenes SET is_active = 1 WHERE id = ? AND game_id = ? RETURNING *').bind(sceneId, gameId).run();
}

export async function listTokens(db: DB, gameId: string, sceneId: string) {
  return db
    .prepare('SELECT * FROM tokens WHERE game_id = ? AND scene_id = ? ORDER BY created_at ASC')
    .bind(gameId, sceneId)
    .all() as Promise<{ results: any[] }>;
}

export async function createToken(db: DB, gameId: string, sceneId: string, token: any) {
  return db
    .prepare(
      "INSERT INTO tokens (game_id, scene_id, owner_id, name, image_url, x, y, hp, max_hp, mp, max_mp, master_only, sheet_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *"
    )
    .bind(
      gameId,
      sceneId,
      token.ownerId,
      token.name,
      token.imageUrl ?? null,
      token.x ?? 0,
      token.y ?? 0,
      token.hp ?? 0,
      token.maxHp ?? 0,
      token.mp ?? 0,
      token.maxMp ?? 0,
      token.masterOnly ? 1 : 0,
      token.sheetId ?? null
    )
    .run();
}

export async function updateToken(db: DB, gameId: string, sceneId: string, tokenId: string, patch: any, requesterId: string, isMaster: boolean) {
  const token = await db
    .prepare('SELECT * FROM tokens WHERE id = ? AND game_id = ? AND scene_id = ?')
    .bind(tokenId, gameId, sceneId)
    .first() as any;
  if (!token) return null;
  const canEdit = isMaster || token.owner_id === requesterId;
  if (!canEdit) return { error: 'no_permission', status: 403 };
  const fields: string[] = [];
  const vals: any[] = [];
  if (patch.x !== undefined) { fields.push('x = ?'); vals.push(patch.x); }
  if (patch.y !== undefined) { fields.push('y = ?'); vals.push(patch.y); }
  if (patch.hp !== undefined) { fields.push('hp = ?'); vals.push(patch.hp); }
  if (patch.maxHp !== undefined) { fields.push('max_hp = ?'); vals.push(patch.maxHp); }
  if (patch.mp !== undefined) { fields.push('mp = ?'); vals.push(patch.mp); }
  if (patch.maxMp !== undefined) { fields.push('max_mp = ?'); vals.push(patch.maxMp); }
  if (patch.name !== undefined) { fields.push('name = ?'); vals.push(patch.name); }
  if (patch.masterOnly !== undefined && isMaster) { fields.push('master_only = ?'); vals.push(patch.masterOnly ? 1 : 0); }
  if (fields.length === 0) return token;
  vals.push(tokenId, gameId, sceneId);
  return db.prepare(`UPDATE tokens SET ${fields.join(', ')} WHERE id = ? AND game_id = ? AND scene_id = ? RETURNING *`).bind(...vals).first();
}

export async function deleteToken(db: DB, gameId: string, sceneId: string, tokenId: string, requesterId: string, isMaster: boolean) {
  const token = await db
    .prepare('SELECT owner_id FROM tokens WHERE id = ? AND game_id = ? AND scene_id = ?')
    .bind(tokenId, gameId, sceneId)
    .first() as any;
  if (!token) return { error: 'not_found', status: 404 };
  if (!isMaster && token.owner_id !== requesterId) return { error: 'no_permission', status: 403 };
  return db.prepare('DELETE FROM tokens WHERE id = ? AND game_id = ? AND scene_id = ?').bind(tokenId, gameId, sceneId).run();
}

export async function listSheets(db: DB, gameId: string) {
  return db.prepare('SELECT * FROM sheets WHERE game_id = ? ORDER BY created_at ASC').bind(gameId).all() as Promise<{ results: any[] }>;
}

export async function createSheet(db: DB, gameId: string, ownerId: string, name: string, attributes: Record<string, string>) {
  return db
    .prepare(
      "INSERT INTO sheets (game_id, owner_id, name, attributes) VALUES (?, ?, ?, ?) RETURNING *"
    )
    .bind(gameId, ownerId, name, JSON.stringify(attributes))
    .run();
}

export async function updateSheet(db: DB, gameId: string, sheetId: string, requesterId: string, isMaster: boolean, patch: any) {
  const sheet = await db.prepare('SELECT * FROM sheets WHERE id = ? AND game_id = ?').bind(sheetId, gameId).first() as any;
  if (!sheet) return { error: 'not_found', status: 404 };
  if (!isMaster && sheet.owner_id !== requesterId) return { error: 'no_permission', status: 403 };
  const fields: string[] = [];
  const vals: any[] = [];
  if (patch.name !== undefined) { fields.push('name = ?'); vals.push(patch.name); }
  if (patch.attributes !== undefined) { fields.push('attributes = ?, updated_at = unixepoch()'); vals.push(JSON.stringify(patch.attributes)); }
  if (fields.length === 0) return sheet;
  vals.push(sheetId, gameId);
  return db.prepare(`UPDATE sheets SET ${fields.join(', ')} WHERE id = ? AND game_id = ? RETURNING *`).bind(...vals).first();
}

export async function deleteSheet(db: DB, gameId: string, sheetId: string, requesterId: string, isMaster: boolean) {
  const sheet = await db.prepare('SELECT owner_id FROM sheets WHERE id = ? AND game_id = ?').bind(sheetId, gameId).first() as any;
  if (!sheet) return { error: 'not_found', status: 404 };
  if (!isMaster && sheet.owner_id !== requesterId) return { error: 'no_permission', status: 403 };
  return db.prepare('DELETE FROM sheets WHERE id = ? AND game_id = ?').bind(sheetId, gameId).run();
}

export async function linkSheetToToken(db: DB, gameId: string, sheetId: string, tokenId: string, requesterId: string, isMaster: boolean) {
  const token = await db.prepare('SELECT owner_id FROM tokens WHERE id = ? AND game_id = ?').bind(tokenId, gameId).first() as any;
  if (!token) return { error: 'not_found', status: 404 };
  if (!isMaster && token.owner_id !== requesterId) return { error: 'no_permission', status: 403 };
  return db
    .prepare('UPDATE tokens SET sheet_id = ? WHERE id = ? AND game_id = ? RETURNING *')
    .bind(sheetId, tokenId, gameId)
    .run();
}

export async function createMessage(db: DB, gameId: string, authorId: string, authorName: string, type: string, content: string, rollJson: string | null, hidden: boolean) {
  return db
    .prepare(
      "INSERT INTO messages (game_id, author_id, author_name, type, content, roll_json, hidden) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *"
    )
    .bind(gameId, authorId, authorName, type, content, rollJson, hidden ? 1 : 0)
    .run();
}

export async function listMessages(db: DB, gameId: string, viewerIsMaster: boolean, viewerId: string) {
  const sql = viewerIsMaster
    ? 'SELECT * FROM messages WHERE game_id = ? ORDER BY created_at ASC'
    : "SELECT * FROM messages WHERE game_id = ? AND (hidden = 0 OR author_id = ?) ORDER BY created_at ASC";
  return db.prepare(sql).bind(gameId, viewerIsMaster ? null : viewerId).all() as Promise<{ results: any[] }>;
}

export async function kickMember(db: DB, gameId: string, memberId: string, requesterId: string, isMaster: boolean) {
  if (!isMaster) return { error: 'no_permission', status: 403 };
  const member = await db.prepare('SELECT user_id FROM members WHERE id = ? AND game_id = ?').bind(memberId, gameId).first() as any;
  if (!member) return { error: 'not_found', status: 404 };
  if (member.user_id === requesterId) return { error: 'cannot_kick_self', status: 400 };
  return db.prepare('DELETE FROM members WHERE id = ? AND game_id = ?').bind(memberId, gameId).run();
}

export async function transferMaster(db: DB, gameId: string, newMasterId: string, requesterId: string) {
  const game = await db.prepare('SELECT master_id FROM games WHERE id = ?').bind(gameId).first() as any;
  if (!game) return { error: 'not_found', status: 404 };
  if (game.master_id !== requesterId) return { error: 'no_permission', status: 403 };
  await db.prepare("UPDATE members SET role = 'jugador' WHERE game_id = ? AND user_id = ?").bind(gameId, requesterId).run();
  await db.prepare("UPDATE members SET role = 'master' WHERE game_id = ? AND user_id = ?").bind(gameId, newMasterId).run();
  return db.prepare('UPDATE games SET master_id = ? WHERE id = ? RETURNING *').bind(newMasterId, gameId).run();
}

// ---------- Iniciativa / turnos ----------

export async function listInitiative(db: DB, gameId: string) {
  return db
    .prepare(
      'SELECT i.id, i.token_id, i.name, i.initiative_value, i.turn_order, t.name as token_name, t.owner_id FROM initiative i LEFT JOIN tokens t ON t.id = i.token_id WHERE i.game_id = ? ORDER BY i.turn_order ASC'
    )
    .bind(gameId)
    .all() as Promise<{ results: any[] }>;
}

export async function setInitiative(db: DB, gameId: string, tokenId: string, name: string, initiativeValue: number, requesterId: string, isMaster: boolean) {
  const token = await db.prepare('SELECT owner_id FROM tokens WHERE id = ? AND game_id = ?').bind(tokenId, gameId).first() as any;
  if (!token) return { error: 'not_found', status: 404 };
  if (!isMaster && token.owner_id !== requesterId) return { error: 'no_permission', status: 403 };

  const existing = await db.prepare('SELECT id FROM initiative WHERE game_id = ? AND token_id = ?').bind(gameId, tokenId).first() as any;
  if (existing) {
    return db
      .prepare('UPDATE initiative SET name = ?, initiative_value = ? WHERE id = ? RETURNING *')
      .bind(name, initiativeValue, existing.id)
      .run();
  }
  // Calcular turn_order como el siguiente disponible
  const { results: all } = await db.prepare('SELECT MAX(turn_order) as max_order FROM initiative WHERE game_id = ?').bind(gameId).all() as any;
  const nextOrder = (all[0]?.max_order ?? -1) + 1;
  return db
    .prepare(
      "INSERT INTO initiative (id, game_id, token_id, name, initiative_value, turn_order) VALUES (lower(hex(randomblob(16))), ?, ?, ?, ?, ?) RETURNING *"
    )
    .bind(gameId, tokenId, name, initiativeValue, nextOrder)
    .run();
}

export async function removeInitiative(db: DB, gameId: string, tokenId: string, requesterId: string, isMaster: boolean) {
  const token = await db.prepare('SELECT owner_id FROM tokens WHERE id = ? AND game_id = ?').bind(tokenId, gameId).first() as any;
  if (!token) return { error: 'not_found', status: 404 };
  if (!isMaster && token.owner_id !== requesterId) return { error: 'no_permission', status: 403 };
  return db.prepare('DELETE FROM initiative WHERE game_id = ? AND token_id = ?').bind(gameId, tokenId).run();
}

export async function nextTurn(db: DB, gameId: string, requesterId: string, isMaster: boolean) {
  if (!isMaster) return { error: 'no_permission', status: 403 };
  const { results: all } = await db
    .prepare('SELECT id, turn_order FROM initiative WHERE game_id = ? ORDER BY turn_order ASC')
    .bind(gameId)
    .all() as any;
  if (!all.length) return { error: 'empty', status: 400 };
  const count = all.length;
  // El primer turno actual pasa al final (turn_order = max + 1), el resto se desplaza -1
  const maxOrder = Math.max(...all.map((r: any) => r.turn_order));
  const firstId = all[0].id;
  await db.prepare('UPDATE initiative SET turn_order = turn_order - 1 WHERE game_id = ?').bind(gameId).run();
  await db.prepare('UPDATE initiative SET turn_order = ? WHERE id = ?').bind(maxOrder, firstId).run();
  const { results: updated } = await db
    .prepare('SELECT * FROM initiative WHERE game_id = ? ORDER BY turn_order ASC')
    .bind(gameId)
    .all() as any;
  return { current_turn: updated[0], initiative: updated };
}

// ---------- Estados alterados en tokens ----------

export async function updateTokenStatus(db: DB, gameId: string, sceneId: string, tokenId: string, statusEffects: string[], requesterId: string, isMaster: boolean) {
  const token = await db.prepare('SELECT owner_id FROM tokens WHERE id = ? AND game_id = ? AND scene_id = ?').bind(tokenId, gameId, sceneId).first() as any;
  if (!token) return { error: 'not_found', status: 404 };
  if (!isMaster && token.owner_id !== requesterId) return { error: 'no_permission', status: 403 };
  return db
    .prepare('UPDATE tokens SET status_effects = ? WHERE id = ? AND game_id = ? AND scene_id = ? RETURNING *')
    .bind(JSON.stringify(statusEffects), tokenId, gameId, sceneId)
    .run();
}

// ---------- Niebla de guerra ----------

export async function listFogOfWar(db: DB, gameId: string, sceneId: string) {
  return db
    .prepare('SELECT * FROM fog_of_war WHERE game_id = ? AND scene_id = ? ORDER BY created_at ASC')
    .bind(gameId, sceneId)
    .all() as Promise<{ results: any[] }>;
}

export async function createFogOfWar(db: DB, gameId: string, sceneId: string, name: string, x: number, y: number, radius: number, requesterId: string, isMaster: boolean) {
  if (!isMaster) return { error: 'no_permission', status: 403 };
  return db
    .prepare(
      "INSERT INTO fog_of_war (game_id, scene_id, name, x, y, radius) VALUES (?, ?, ?, ?, ?, ?) RETURNING *"
    )
    .bind(gameId, sceneId, name, x, y, radius)
    .run();
}

export async function revealFogOfWar(db: DB, gameId: string, fogId: string, requesterId: string, isMaster: boolean) {
  if (!isMaster) return { error: 'no_permission', status: 403 };
  return db
    .prepare('UPDATE fog_of_war SET revealed = 1 WHERE id = ? AND game_id = ? RETURNING *')
    .bind(fogId, gameId)
    .run();
}

// ---------- Biblioteca de mapas y tokens ----------

export async function listLibrary(db: DB, ownerId: string) {
  return db
    .prepare('SELECT * FROM library WHERE owner_id = ? ORDER BY created_at DESC')
    .bind(ownerId)
    .all() as Promise<{ results: any[] }>;
}

export async function createLibraryItem(db: DB, ownerId: string, type: string, name: string, url: string, tags: string[]) {
  return db
    .prepare(
      "INSERT INTO library (owner_id, type, name, url, tags) VALUES (?, ?, ?, ?, ?) RETURNING *"
    )
    .bind(ownerId, type, name, url, JSON.stringify(tags))
    .run();
}

export async function deleteLibraryItem(db: DB, itemId: string, ownerId: string) {
  return db
    .prepare('DELETE FROM library WHERE id = ? AND owner_id = ?')
    .bind(itemId, ownerId)
    .run();
}

// ---------- Notas privadas del máster ----------

export async function listMasterNotes(db: DB, gameId: string, requesterId: string, isMaster: boolean) {
  if (!isMaster) return { error: 'no_permission', status: 403 };
  return db
    .prepare('SELECT * FROM master_notes WHERE game_id = ? ORDER BY updated_at DESC')
    .bind(gameId)
    .all() as Promise<{ results: any[] }>;
}

export async function createMasterNote(db: DB, gameId: string, title: string, content: string, requesterId: string, isMaster: boolean) {
  if (!isMaster) return { error: 'no_permission', status: 403 };
  return db
    .prepare(
      "INSERT INTO master_notes (game_id, title, content) VALUES (?, ?, ?) RETURNING *"
    )
    .bind(gameId, title, content)
    .run();
}

export async function updateMasterNote(db: DB, gameId: string, noteId: string, title: string, content: string, requesterId: string, isMaster: boolean) {
  if (!isMaster) return { error: 'no_permission', status: 403 };
  return db
    .prepare(
      "UPDATE master_notes SET title = ?, content = ?, updated_at = unixepoch() WHERE id = ? AND game_id = ? RETURNING *"
    )
    .bind(title, content, noteId, gameId)
    .run();
}

export async function deleteMasterNote(db: DB, gameId: string, noteId: string, requesterId: string, isMaster: boolean) {
  if (!isMaster) return { error: 'no_permission', status: 403 };
  return db
    .prepare('DELETE FROM master_notes WHERE id = ? AND game_id = ?')
    .bind(noteId, gameId)
    .run();
}