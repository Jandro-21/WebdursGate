/**
 * Durable Object: un objeto por sala/partida. Mantiene las conexiones WebSocket
 * vivas y el estado en memoria, con persistencia en D1.
 *
 * El servidor es la fuente de verdad: el cliente envía intenciones (mover token,
 * tirar dados, escribir chat) y el DO valida, persiste y difunde a la sala.
 * Habilita hibernación para que el DO duerma cuando no hay actividad.
 */
import { DurableObject } from 'cloudflare:workers';
import { rollDice } from './dice';
import type { Env } from './env';

type StoredUser = { id: string; name: string; role: 'master' | 'jugador' };
type RoomSocket = WebSocket & { user?: StoredUser };

export class Room extends DurableObject<Env> {
  private sockets = new Set<RoomSocket>();
  private gameId: string;
  private _state: DurableObjectState;

  constructor(state: DurableObjectState, env: Env) {
    super(state, env);
    this._state = state;
    const parts = String(state.id).split(':');
    this.gameId = parts[parts.length - 1];
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // WebSocket nativo hacia la sala
    if (request.headers.get('Upgrade') === 'websocket') {
      const pair = new WebSocketPair() as [WebSocket, WebSocket];
      const [client, server] = pair as unknown as [RoomSocket, RoomSocket];
      server.accept();

      // Hibernación del Durable Object al aceptar el WebSocket
      (this._state as any).acceptWebSocket?.(server);

      this.sockets.add(server);
      server.addEventListener('message', (evt: MessageEvent) => this.onMessage(server, evt.data));
      server.addEventListener('close', () => this.sockets.delete(server));
      server.addEventListener('error', () => this.sockets.delete(server));

      return new Response(null, { status: 101, webSocket: client as unknown as WebSocket });
    }

    return new Response('Not found', { status: 404 });
  }

  private broadcast(message: object, exclude?: RoomSocket) {
    const payload = JSON.stringify(message);
    for (const ws of this.sockets) {
      if (ws === exclude) continue;
      if (ws.readyState === WebSocket.OPEN) ws.send(payload);
    }
  }

  private send(ws: RoomSocket, message: object) {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
  }

  private async loadState() {
    const { results: games } = await this.env.DB.prepare(
      'SELECT * FROM games WHERE id = ?'
    ).bind(this.gameId).all() as any;
    const game = games[0];
    if (!game) return null;

    const { results: members } = await this.env.DB.prepare(
      'SELECT m.user_id, m.role, u.name FROM members m JOIN users u ON u.id = m.user_id WHERE m.game_id = ?'
    ).bind(this.gameId).all() as any;

    const { results: scenes } = await this.env.DB.prepare(
      'SELECT * FROM scenes WHERE game_id = ? ORDER BY is_active DESC, created_at ASC'
    ).bind(this.gameId).all() as any;

    const activeScene = scenes.find((s: any) => s.is_active) || scenes[0];
    const { results: tokens } = activeScene
      ? await this.env.DB.prepare(
          'SELECT * FROM tokens WHERE game_id = ? AND scene_id = ? ORDER BY created_at ASC'
        ).bind(this.gameId, activeScene.id).all() as any
      : { results: [] };

    return { game, members, scenes, activeScene, tokens };
  }

  private async isMember(userId: string): Promise<boolean> {
    const { results } = await this.env.DB.prepare(
      'SELECT 1 FROM members WHERE game_id = ? AND user_id = ?'
    ).bind(this.gameId, userId).all() as any;
    return results.length > 0;
  }

  private async onMessage(ws: RoomSocket, data: unknown) {
    let msg: any;
    try { msg = JSON.parse(String(data)); } catch { return; }
    const { type } = msg;

    // --- join: autenticar y sincronizar estado completo ---
    if (type === 'join') {
      const token = msg.token;
      if (!token) { this.send(ws, { type: 'error', message: 'token_requerido' }); return; }
      const payload = await this.verifyToken(token);
      if (!payload) { this.send(ws, { type: 'error', message: 'token_invalido' }); return; }
      const userId = String(payload.sub || payload.userId || payload.id);
      if (!(await this.isMember(userId))) {
        this.send(ws, { type: 'error', message: 'no_es_miembro' }); return;
      }
      const role = payload.role || (await this.getUserRole(userId));
      ws.user = { id: userId, name: String(payload.name || payload.email || 'Usuario'), role: role as any };

      const state = await this.loadState();
      if (!state) { this.send(ws, { type: 'error', message: 'partida_no_encontrada' }); return; }
      this.send(ws, { type: 'state', ...state });
      this.broadcast({ type: 'member:joined', members: state.members }, ws);
      return;
    }

    const user = ws.user;
    if (!user) { this.send(ws, { type: 'error', message: 'no_autenticado' }); return; }
    const isMaster = user.role === 'master';

    // --- token:move: el DO valida permisos y persiste ---
    if (type === 'token:move') {
      const { tokenId, x, y } = msg;
      const token = await this.env.DB.prepare(
        'SELECT owner_id FROM tokens WHERE id = ? AND game_id = ?'
      ).bind(tokenId, this.gameId).first() as any;
      if (!token) { this.send(ws, { type: 'error', message: 'token_no_encontrado' }); return; }
      if (!isMaster && token.owner_id !== user.id) {
        this.send(ws, { type: 'error', message: 'no_puedes_mover_este_token' }); return;
      }
      await this.env.DB.prepare(
        'UPDATE tokens SET x = ?, y = ? WHERE id = ? AND game_id = ?'
      ).bind(Math.round(x), Math.round(y), tokenId, this.gameId).run();
      this.broadcast({ type: 'token:updated', tokenId, x: Math.round(x), y: Math.round(y) });
      return;
    }

    // --- token:update (bars/hp/name) ---
    if (type === 'token:update') {
      const { tokenId, hp, maxHp, mp, maxMp, name } = msg;
      const token = await this.env.DB.prepare(
        'SELECT owner_id FROM tokens WHERE id = ? AND game_id = ?'
      ).bind(tokenId, this.gameId).first() as any;
      if (!token) { this.send(ws, { type: 'error', message: 'token_no_encontrado' }); return; }
      if (!isMaster && token.owner_id !== user.id) {
        this.send(ws, { type: 'error', message: 'no_puedes_editar_este_token' }); return;
      }
      await this.env.DB.prepare(
        'UPDATE tokens SET hp = COALESCE(?, hp), max_hp = COALESCE(?, max_hp), mp = COALESCE(?, mp), max_mp = COALESCE(?, max_mp), name = COALESCE(?, name) WHERE id = ? AND game_id = ?'
      ).bind(hp, maxHp, mp, maxMp, name, tokenId, this.gameId).run();
      this.broadcast({ type: 'token:updated', tokenId, hp, maxHp, mp, maxMp, name });
      return;
    }

    // --- dice:roll: el servidor tira y guarda (no confía en el cliente) ---
    if (type === 'dice:roll') {
      const { notation, hidden } = msg;
      const roll = rollDice(notation);
      if (!roll) { this.send(ws, { type: 'error', message: 'tirada_invalida' }); return; }
      const isHidden = !!hidden && isMaster;
      const rollJson = JSON.stringify(roll);
      const { results } = await this.env.DB.prepare(
        "INSERT INTO messages (game_id, author_id, author_name, type, content, roll_json, hidden) VALUES (?, ?, ?, 'roll', ?, ?, ?) RETURNING id, created_at"
      ).bind(this.gameId, user.id, user.name, `*${user.name}* tira ${notation}`, rollJson, isHidden ? 1 : 0).run() as any;
      const messageId = results[0].id;
      const createdAt = results[0].created_at;
      this.broadcast({
        type: 'roll',
        roll,
        message: { id: messageId, gameId: this.gameId, authorId: user.id, authorName: user.name, type: 'roll', content: `*${user.name}* tira ${notation}`, rollJson, hidden: isHidden, createdAt },
        hidden: isHidden,
      });
      return;
    }

    // --- chat ---
    if (type === 'chat') {
      const { content } = msg;
      if (!content || typeof content !== 'string') return;
      const { results } = await this.env.DB.prepare(
        "INSERT INTO messages (game_id, author_id, author_name, type, content, roll_json, hidden) VALUES (?, ?, ?, 'chat', ?, NULL, 0) RETURNING id, created_at"
      ).bind(this.gameId, user.id, user.name, content).run() as any;
      const message = {
        id: results[0].id, gameId: this.gameId, authorId: user.id, authorName: user.name,
        type: 'chat', content, rollJson: null, hidden: 0, createdAt: results[0].created_at,
      };
      this.broadcast({ type: 'chat', message });
      return;
    }

    // --- scene:change (solo máster) ---
    if (type === 'scene:change') {
      if (!isMaster) { this.send(ws, { type: 'error', message: 'solo_el_maestro_cambia_escena' }); return; }
      const { sceneId } = msg;
      await this.env.DB.prepare('UPDATE scenes SET is_active = 0 WHERE game_id = ?').bind(this.gameId).run();
      const { results } = await this.env.DB.prepare(
        'UPDATE scenes SET is_active = 1 WHERE id = ? AND game_id = ? RETURNING *'
      ).bind(sceneId, this.gameId).run() as any;
      const scene = results[0];
      const { results: tokens } = await this.env.DB.prepare(
        'SELECT * FROM tokens WHERE game_id = ? AND scene_id = ? ORDER BY created_at ASC'
      ).bind(this.gameId, scene.id).all() as any;
      this.broadcast({ type: 'scene:changed', scene, tokens });
      return;
    }
  }

  private async verifyToken(token: string): Promise<any | null> {
    try {
      const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(typeof this.env.JWT_SECRET === 'string' ? this.env.JWT_SECRET : 'dev-secret-change-me'),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['verify']
      );
      const [header, body, sig] = token.split('.');
      if (!header || !body || !sig) return null;
      const b64 = (s: string) => s.replace(/-/g, '+').replace(/_/g, '/');
      const pad = (s: string) => s + '='.repeat((4 - (s.length % 4)) % 4);
      const sigBytes = new Uint8Array(atob(pad(b64(sig))).split('').map((c) => c.charCodeAt(0)));
      const ok = await crypto.subtle.verify(
        'HMAC',
        key,
        sigBytes.buffer as ArrayBuffer,
        new TextEncoder().encode(`${header}.${body}`)
      );
      if (!ok) return null;
      const payload = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(pad(b64(body))), (c) => c.charCodeAt(0))));
      if (payload.exp && Date.now() >= payload.exp * 1000) return null;
      return payload;
    } catch { return null; }
  }

  private async getUserRole(userId: string): Promise<'master' | 'jugador'> {
    const { results } = await this.env.DB.prepare(
      'SELECT role FROM members WHERE game_id = ? AND user_id = ?'
    ).bind(this.gameId, userId).all() as any;
    return (results[0]?.role as any) || 'jugador';
  }
}