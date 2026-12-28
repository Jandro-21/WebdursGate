/**
 * Backend: Cloudflare Workers + Hono (API REST) + Durable Objects (WebSocket).
 *
 * Rutas REST:
 *   POST   /auth/register, /auth/login, GET  /auth/me
 *   GET    /games, POST /games
 *   GET    /games/:id
 *   POST   /games/:id/join, POST /games/:id/leave
 *   DELETE /games/:id/members/:memberId (kick, master)
 *   POST   /games/:id/transfer-master (master)
 *   GET    /games/:id/scenes, POST /games/:id/scenes
 *   POST   /games/:id/scenes/:sceneId/activate (master)
 *   GET    /games/:id/scenes/:sceneId/tokens, POST .../tokens
 *   PATCH  /games/:id/scenes/:sceneId/tokens/:tokenId
 *   DELETE /games/:id/scenes/:sceneId/tokens/:tokenId
 *   GET    /games/:id/sheets, POST /games/:id/sheets
 *   PATCH  /games/:id/sheets/:sheetId, DELETE /games/:id/sheets/:sheetId
 *   POST   /games/:id/sheets/:sheetId/link/:tokenId
 *   POST   /games/:id/dice/roll, GET /games/:id/dice
 *   GET    /games/:id/messages, POST /games/:id/messages
 *   GET    /ws/rooms/:gameId  -> Durable Object (WebSocket nativo, hibernación)
 */
import { Hono } from 'hono';
import { signJwt, hashPassword, verifyPassword } from './auth';
import {
  getUserByEmail, createUser, updateUser, createGame, addMember, listMembers, getGame,
  listGamesForUser, listScenes, createScene, updateScene, setActiveScene, listTokens,
  createToken, updateToken, deleteToken, listSheets, createSheet, updateSheet,
  deleteSheet, linkSheetToToken, createMessage, listMessages, kickMember,
  transferMaster, listInitiative, setInitiative, removeInitiative, nextTurn,
  updateTokenStatus, listFogOfWar, createFogOfWar, revealFogOfWar,
  listLibrary, createLibraryItem, deleteLibraryItem,
  listMasterNotes, createMasterNote, updateMasterNote, deleteMasterNote,
} from './db';
import { authMiddleware } from './middleware/auth';
import type { AppEnv, Env } from './env';
import { rollDice } from './dice';

function allowedOrigin(reqOrigin: string | null, env: Env): string {
  const allowed = env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
  if (reqOrigin && allowed.includes(reqOrigin)) return reqOrigin;
  return allowed[0] || '*';
}

export default new Hono<AppEnv>()
  // CORS para el front en Vercel (preflight incluido)
  .use('*', async (c, next) => {
    const env = c.env as unknown as Env;
    const origin = allowedOrigin(c.req.header('origin') ?? null, env);
    c.header('Access-Control-Allow-Origin', origin);
    c.header('Access-Control-Allow-Credentials', 'true');
    c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    c.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    if (c.req.method === 'OPTIONS') return c.body(null, 204);
    await next();
  })

  // ---------- Auth ----------
  .post('/auth/register', async (c) => {
    const env = c.env as unknown as Env;
    const { email, password, name } = await c.req.json<{ email: string; password: string; name?: string }>();
    if (!email || !password) return c.json({ error: 'email_y_password_requeridos' }, 400);
    const exists = await getUserByEmail(env.DB, email);
    if (exists) return c.json({ error: 'email_ya_registrado' }, 409);
    const passwordHash = await hashPassword(password);
    const user = await createUser(env.DB, email, passwordHash, name || email.split('@')[0]);
    if (!user) return c.json({ error: 'no_se_pudo_crear_usuario' }, 500);
    const game = await createGame(env.DB, 'Demo', '', user.id);
    if (!game) return c.json({ error: 'no_se_pudo_crear_partida' }, 500);
    await addMember(env.DB, game.id, user.id, 'master');
    const token = await signJwt({ sub: user.id, email: user.email, name: user.name, role: 'master' });
    return c.json({ token, user: { id: user.id, email: user.email, name: user.name } });
  })

  .post('/auth/login', async (c) => {
    const env = c.env as unknown as Env;
    const { email, password } = await c.req.json<{ email: string; password: string }>();
    const user = await getUserByEmail(env.DB, email);
    if (!user) return c.json({ error: 'credenciales_invalidas' }, 401);
    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) return c.json({ error: 'credenciales_invalidas' }, 401);
    const { results: memberships } = await env.DB.prepare(
      'SELECT g.id, m.role FROM members m JOIN games g ON g.id = m.game_id WHERE m.user_id = ?'
    ).bind(user.id).all() as any;
    const primary = memberships[0];
    const role = primary?.role || 'jugador';
    const token = await signJwt({ sub: user.id, email: user.email, name: user.name, role, gameId: primary?.id });
    return c.json({ token, user: { id: user.id, email: user.email, name: user.name, role } });
  })

  .get('/auth/me', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const userRow = await getUserByEmail(env.DB, String(user.email));
    if (!userRow) return c.json({ error: 'usuario_no_encontrado' }, 404);
    return c.json({ id: userRow.id, email: userRow.email, name: userRow.name, avatar_url: userRow.avatar_url });
  })

  .patch('/auth/me', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const { name, avatar_url } = await c.req.json<{ name?: string; avatar_url?: string | null }>();
    const updated = await updateUser(env.DB, String(user.sub), { name, avatar_url });
    if (!updated) return c.json({ error: 'usuario_no_encontrado' }, 404);
    return c.json({ id: updated.id, email: updated.email, name: updated.name, avatar_url: updated.avatar_url });
  })

  // ---------- Partidas ----------
  .get('/games', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const { results } = await listGamesForUser(env.DB, String(user.sub));
    return c.json(results.map((g: any) => ({ id: g.id, name: g.name, system: g.system, master_id: g.master_id, role: g.role, invite_code: g.invite_code, created_at: g.created_at })));
  })

  .post('/games', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const { name, system } = await c.req.json<{ name?: string; system?: string }>();
    if (!name) return c.json({ error: 'nombre_requerido' }, 400);
    const game = await createGame(env.DB, name, system || '', String(user.sub));
    if (!game) return c.json({ error: 'no_se_pudo_crear_partida' }, 500);
    await addMember(env.DB, game.id, String(user.sub), 'master');
    return c.json({ id: game.id, name: game.name, system: game.system, master_id: game.master_id, role: 'master', invite_code: game.invite_code });
  })

  .get('/games/:id', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    const { results: members } = await listMembers(env.DB, game.id);
    return c.json({ ...game, members: members.map((m: any) => ({ id: m.id, userId: m.user_id, name: m.name, role: m.role, avatar_url: m.avatar_url })) });
  })

  .post('/games/:id/join', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const gameId = c.req.param('id');
    const { invite_code } = await c.req.json<{ invite_code?: string }>();
    const game = await getGame(env.DB, gameId);
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    if (invite_code && invite_code !== game.invite_code) return c.json({ error: 'codigo_invalido' }, 403);
    await addMember(env.DB, gameId, String(user.sub), 'jugador');
    return c.json({ ok: true, gameId, role: 'jugador' });
  })

  .post('/games/:id/leave', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const gameId = c.req.param('id');
    await env.DB.prepare('DELETE FROM members WHERE game_id = ? AND user_id = ?').bind(gameId, String(user.sub)).run();
    return c.json({ ok: true });
  })

  .delete('/games/:id/members/:memberId', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    if (game.master_id !== String(user.sub)) return c.json({ error: 'solo_el_maestro_puede_expulsar' }, 403);
    const res = await kickMember(env.DB, c.req.param('id'), c.req.param('memberId'), String(user.sub), true);
    if (res.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true });
  })

  .post('/games/:id/transfer-master', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const { memberId } = await c.req.json<{ memberId: string }>();
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    if (game.master_id !== String(user.sub)) return c.json({ error: 'solo_el_maestro_puede_transferir' }, 403);
    const res = await transferMaster(env.DB, c.req.param('id'), memberId, String(user.sub));
    if (res.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true, master_id: memberId });
  })

  // ---------- Escenas ----------
  .get('/games/:id/scenes', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const { results } = await listScenes(env.DB, c.req.param('id'));
    return c.json(results);
  })

  .post('/games/:id/scenes', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    if (game.master_id !== String(user.sub)) return c.json({ error: 'solo_el_maestro_crea_escenas' }, 403);
    const { name, map_url } = await c.req.json<{ name?: string; map_url?: string }>();
    await createScene(env.DB, c.req.param('id'), name || 'Escena', map_url || null);
    return c.json({ ok: true });
  })

  .patch('/games/:id/scenes/:sceneId', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    if (game.master_id !== String(user.sub)) return c.json({ error: 'solo_el_maestro_edita_escenas' }, 403);
    const patch = await c.req.json<{ name?: string; map_url?: string | null; grid_size?: number; show_grid?: boolean; snap?: boolean }>();
    const res = await updateScene(env.DB, c.req.param('id'), c.req.param('sceneId'), String(user.sub), true, patch);
    if (res?.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true, scene: res });
  })

  .post('/games/:id/scenes/:sceneId/activate', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    if (game.master_id !== String(user.sub)) return c.json({ error: 'solo_el_maestro_cambia_escena' }, 403);
    await setActiveScene(env.DB, c.req.param('id'), c.req.param('sceneId'));
    return c.json({ ok: true });
  })

  // ---------- Tokens ----------
  .get('/games/:id/scenes/:sceneId/tokens', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const { results } = await listTokens(env.DB, c.req.param('id'), c.req.param('sceneId'));
    return c.json(results.map((t: any) => ({ id: t.id, ownerId: t.owner_id, name: t.name, imageUrl: t.image_url, x: t.x, y: t.y, hp: t.hp, maxHp: t.max_hp, mp: t.mp, maxMp: t.max_mp, masterOnly: !!t.master_only, sheetId: t.sheet_id })));
  })

  .post('/games/:id/scenes/:sceneId/tokens', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    const body = await c.req.json();
    await createToken(env.DB, c.req.param('id'), c.req.param('sceneId'), { ownerId: String(user.sub), ...body });
    return c.json({ ok: true });
  })

  .patch('/games/:id/scenes/:sceneId/tokens/:tokenId', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    const isMaster = game.master_id === String(user.sub);
    const patch = await c.req.json<{ x?: number; y?: number; hp?: number; maxHp?: number; mp?: number; maxMp?: number; name?: string; masterOnly?: boolean }>();
    const res = await updateToken(env.DB, c.req.param('id'), c.req.param('sceneId'), c.req.param('tokenId'), patch, String(user.sub), isMaster);
    if (res?.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true, token: res });
  })

  .delete('/games/:id/scenes/:sceneId/tokens/:tokenId', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    const isMaster = game.master_id === String(user.sub);
    const res = await deleteToken(env.DB, c.req.param('id'), c.req.param('sceneId'), c.req.param('tokenId'), String(user.sub), isMaster);
    if (res?.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true });
  })

  // ---------- Iniciativa / turnos ----------
  .get('/games/:id/initiative', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const { results } = await listInitiative(env.DB, c.req.param('id'));
    return c.json(results.map((i: any) => ({
      id: i.id, tokenId: i.token_id, name: i.name, initiativeValue: i.initiative_value,
      turnOrder: i.turn_order, tokenName: i.token_name, ownerId: i.owner_id,
    })));
  })

  .post('/games/:id/initiative', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    const isMaster = game.master_id === String(user.sub);
    const { tokenId, name, initiativeValue } = await c.req.json<{ tokenId: string; name?: string; initiativeValue?: number }>();
    if (!tokenId) return c.json({ error: 'token_requerido' }, 400);
    const res = await setInitiative(env.DB, c.req.param('id'), tokenId, name || 'Token', initiativeValue ?? 0, String(user.sub), isMaster);
    if (res?.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true });
  })

  .delete('/games/:id/initiative/:tokenId', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    const isMaster = game.master_id === String(user.sub);
    const res = await removeInitiative(env.DB, c.req.param('id'), c.req.param('tokenId'), String(user.sub), isMaster);
    if (res?.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true });
  })

  .post('/games/:id/initiative/next', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    const isMaster = game.master_id === String(user.sub);
    const res = await nextTurn(env.DB, c.req.param('id'), String(user.sub), isMaster);
    if (res?.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true, ...res });
  })

  // ---------- Estados alterados en tokens ----------
  .patch('/games/:id/scenes/:sceneId/tokens/:tokenId/status', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    const isMaster = game.master_id === String(user.sub);
    const { statusEffects } = await c.req.json<{ statusEffects: string[] }>();
    if (!Array.isArray(statusEffects)) return c.json({ error: 'statusEffects_requerido' }, 400);
    const res = await updateTokenStatus(env.DB, c.req.param('id'), c.req.param('sceneId'), c.req.param('tokenId'), statusEffects, String(user.sub), isMaster);
    if (res?.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true, token: res });
  })

  // ---------- Fichas ----------
  .get('/games/:id/sheets', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const { results } = await listSheets(env.DB, c.req.param('id'));
    return c.json(results.map((s: any) => ({ id: s.id, ownerId: s.owner_id, name: s.name, attributes: JSON.parse(s.attributes || '{}'), created_at: s.created_at })));
  })

  .post('/games/:id/sheets', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const { name, attributes } = await c.req.json<{ name?: string; attributes?: Record<string, string> }>();
    await createSheet(env.DB, c.req.param('id'), String(user.sub), name || 'Personaje', attributes || {});
    return c.json({ ok: true });
  })

  .patch('/games/:id/sheets/:sheetId', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    const isMaster = game.master_id === String(user.sub);
    const patch = await c.req.json<{ name?: string; attributes?: Record<string, string> }>();
    const res = await updateSheet(env.DB, c.req.param('id'), c.req.param('sheetId'), String(user.sub), isMaster, patch);
    if (res?.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true, sheet: res });
  })

  .delete('/games/:id/sheets/:sheetId', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    const isMaster = game.master_id === String(user.sub);
    const res = await deleteSheet(env.DB, c.req.param('id'), c.req.param('sheetId'), String(user.sub), isMaster);
    if (res?.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true });
  })

  .post('/games/:id/sheets/:sheetId/link/:tokenId', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    const isMaster = game.master_id === String(user.sub);
    const res = await linkSheetToToken(env.DB, c.req.param('id'), c.req.param('sheetId'), c.req.param('tokenId'), String(user.sub), isMaster);
    if (res?.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true });
  })

  // ---------- Dados ----------
  .post('/games/:id/dice/roll', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    const { notation, hidden } = await c.req.json<{ notation: string; hidden?: boolean }>();
    const roll = rollDice(notation);
    if (!roll) return c.json({ error: 'tirada_invalida' }, 400);
    const isHidden = !!hidden && game.master_id === String(user.sub);
    await createMessage(env.DB, c.req.param('id'), String(user.sub), String(user.name || user.email), 'roll', `*${user.name}* tira ${notation}`, JSON.stringify(roll), isHidden);
    return c.json({ ok: true, roll, hidden: isHidden });
  })

  .get('/games/:id/dice', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    const isMaster = game.master_id === String(user.sub);
    const { results } = await listMessages(env.DB, c.req.param('id'), isMaster, String(user.sub));
    const rolls = results.filter((m: any) => m.type === 'roll').map((m: any) => {
      const r = JSON.parse(m.roll_json || '{}');
      return { id: m.id, author_id: m.author_id, author_name: m.author_name, notation: r.notation, total: r.total, hidden: !!m.hidden, created_at: m.created_at };
    });
    return c.json(rolls);
  })

  // ---------- Chat ----------
  .get('/games/:id/messages', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    const isMaster = game.master_id === String(user.sub);
    const { results } = await listMessages(env.DB, c.req.param('id'), isMaster, String(user.sub));
    return c.json(results.map((m: any) => ({ id: m.id, authorId: m.author_id, authorName: m.author_name, type: m.type, content: m.content, roll: m.roll_json ? JSON.parse(m.roll_json) : null, hidden: !!m.hidden, createdAt: m.created_at })));
  })

  .post('/games/:id/messages', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    const { content } = await c.req.json<{ content: string }>();
    if (!content) return c.json({ error: 'contenido_requerido' }, 400);
    await createMessage(env.DB, c.req.param('id'), String(user.sub), String(user.name || user.email), 'chat', content, null, false);
    return c.json({ ok: true });
  })

  // ---------- Niebla de guerra ----------
  .get('/games/:id/scenes/:sceneId/fog', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const { results } = await listFogOfWar(env.DB, c.req.param('id'), c.req.param('sceneId'));
    return c.json(results);
  })

  .post('/games/:id/scenes/:sceneId/fog', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    if (game.master_id !== String(user.sub)) return c.json({ error: 'solo_el_maestro_maneja_niebla' }, 403);
    const { name, x, y, radius } = await c.req.json<{ name?: string; x?: number; y?: number; radius?: number }>();
    const res = await createFogOfWar(env.DB, c.req.param('id'), c.req.param('sceneId'), name || 'Zona oculta', x ?? 0, y ?? 0, radius ?? 60, String(user.sub), true);
    if (res?.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true, fog: res });
  })

  .post('/games/:id/fog/:fogId/reveal', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    if (game.master_id !== String(user.sub)) return c.json({ error: 'solo_el_maestro_revela_niebla' }, 403);
    const res = await revealFogOfWar(env.DB, c.req.param('id'), c.req.param('fogId'), String(user.sub), true);
    if (res?.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true });
  })

  // ---------- Biblioteca ----------
  .get('/library', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const { results } = await listLibrary(env.DB, String(user.sub));
    return c.json(results);
  })

  .post('/library', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const { type, name, url, tags } = await c.req.json<{ type?: string; name?: string; url?: string; tags?: string[] }>();
    if (!type || !name || !url) return c.json({ error: 'tipo_nombre_url_requeridos' }, 400);
    const res = await createLibraryItem(env.DB, String(user.sub), type, name, url, tags || []);
    return c.json({ ok: true, item: res });
  })

  .delete('/library/:itemId', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    await deleteLibraryItem(env.DB, c.req.param('itemId'), String(user.sub));
    return c.json({ ok: true });
  })

  // ---------- Notas privadas del máster ----------
  .get('/games/:id/master-notes', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    if (game.master_id !== String(user.sub)) return c.json({ error: 'solo_el_maestro_ve_notas' }, 403);
    const res = await listMasterNotes(env.DB, c.req.param('id'), String(user.sub), true);
    if ('error' in res) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json(res.results);
  })

  .post('/games/:id/master-notes', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    if (game.master_id !== String(user.sub)) return c.json({ error: 'solo_el_maestro_escribe_notas' }, 403);
    const { title, content } = await c.req.json<{ title?: string; content?: string }>();
    const res = await createMasterNote(env.DB, c.req.param('id'), title || '', content || '', String(user.sub), true);
    if (res?.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true, note: res });
  })

  .patch('/games/:id/master-notes/:noteId', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    if (game.master_id !== String(user.sub)) return c.json({ error: 'solo_el_maestro_edita_notas' }, 403);
    const { title, content } = await c.req.json<{ title?: string; content?: string }>();
    const res = await updateMasterNote(env.DB, c.req.param('id'), c.req.param('noteId'), title || '', content || '', String(user.sub), true);
    if (res?.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true, note: res });
  })

  .delete('/games/:id/master-notes/:noteId', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const user = c.get('user');
    const game = await getGame(env.DB, c.req.param('id'));
    if (!game) return c.json({ error: 'partida_no_encontrada' }, 404);
    if (game.master_id !== String(user.sub)) return c.json({ error: 'solo_el_maestro_borra_notas' }, 403);
    const res = await deleteMasterNote(env.DB, c.req.param('id'), c.req.param('noteId'), String(user.sub), true);
    if (res?.error) return c.json({ error: res.error }, (res.status ?? 400) as any);
    return c.json({ ok: true });
  })

  // ---------- WebSocket (Durable Object por sala) ----------
  .get('/ws/rooms/:gameId', authMiddleware, async (c) => {
    const env = c.env as unknown as Env;
    const gameId = c.req.param('gameId');
    const id = env.ROOM.idFromString(gameId);
    const stub = env.ROOM.get(id);
    return stub.fetch(c.req.raw);
  });

// ---------- Durable Objects ----------
// Wrangler requiere que las clases de Durable Objects declaradas en wrangler.toml
// se exporten desde el entry point.
export { Room } from './room';