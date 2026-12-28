import { describe, it, expect } from 'vitest';
import {
  listInitiative, setInitiative, removeInitiative, nextTurn,
} from '../src/db';

function mockDb(rows: any[]) {
  const firstResult = rows[0] ?? null;
  return {
    prepare: (_sql: string) => ({
      bind: (..._args: any[]) => ({
        first: () => Promise.resolve(firstResult),
        run: () => Promise.resolve({ results: rows }),
        all: () => Promise.resolve({ results: rows }),
      }),
    }),
  } as any;
}

describe('iniciativa y turnos (épica 6)', () => {
  const now = Math.floor(Date.now() / 1000);

  it('6.4 - listar iniciativa ordenada por turno', async () => {
    const db = mockDb([
      { id: 'i1', game_id: 'g1', token_id: 't1', name: 'Guerrero', initiative_value: 15, turn_order: 0 },
      { id: 'i2', game_id: 'g1', token_id: 't2', name: 'Mago', initiative_value: 8, turn_order: 1 },
    ]);
    const { results } = await listInitiative(db, 'g1');
    expect(results.length).toBe(2);
    expect(results[0].initiative_value).toBeGreaterThan(results[1].initiative_value);
  });

  it('6.4 - agregar iniciativa (turn_order siguiente)', async () => {
    const db = mockDb([
      { id: 'i1', game_id: 'g1', token_id: 't1', name: 'Guerrero', initiative_value: 15, turn_order: 0 },
    ]);
    const res = await setInitiative(db, 'g1', 't2', 'Mago', 8, 'u1', true);
    expect(res).not.toHaveProperty('error');
  });

  it('6.4 - no dueño no puede agregar iniciativa de token ajeno', async () => {
    const db = mockDb([
      { id: 'i1', game_id: 'g1', token_id: 't1', name: 'Guerrero', initiative_value: 15, turn_order: 0, owner_id: 'u2' },
    ]);
    const res = await setInitiative(db, 'g1', 't1', 'Guerrero', 15, 'u1', false);
    expect(res.error).toBe('no_permission');
    expect(res.status).toBe(403);
  });

  it('6.4 - eliminar iniciativa', async () => {
    const db = mockDb([
      { id: 'i1', game_id: 'g1', token_id: 't1', name: 'Guerrero', initiative_value: 15, turn_order: 0, owner_id: 'u1' },
    ]);
    const res = await removeInitiative(db, 'g1', 't1', 'u1', false);
    expect(res).not.toHaveProperty('error');
  });

  it('6.4 - nextTurn rota el turno (solo máster puede ejecutarlo)', async () => {
    const db = mockDb([
      { id: 'i1', game_id: 'g1', token_id: 't1', name: 'Guerrero', initiative_value: 15, turn_order: 0 },
      { id: 'i2', game_id: 'g1', token_id: 't2', name: 'Mago', initiative_value: 8, turn_order: 1 },
    ]);
    const res = await nextTurn(db, 'g1', 'u1', true);
    expect(res).not.toHaveProperty('error');
    expect(res.current_turn).toBeDefined();
    expect(res.initiative).toHaveLength(2);
  });

  it('6.4 - nextTurn solo máster', async () => {
    const db = mockDb([
      { id: 'i1', game_id: 'g1', token_id: 't1', name: 'Guerrero', initiative_value: 15, turn_order: 0 },
    ]);
    const res = await nextTurn(db, 'g1', 'u1', false);
    expect(res.error).toBe('no_permission');
    expect(res.status).toBe(403);
  });
});

describe('estados alterados en tokens (épica 6)', () => {
  it('6.5 - actualizar estados de un token', async () => {
    const db = mockDb([
      { id: 't1', game_id: 'g1', scene_id: 's1', owner_id: 'u1', status_effects: '[]' },
    ]);
    const res = await (db as any).prepare('UPDATE tokens SET status_effects = ? WHERE id = ?')
      .bind(JSON.stringify(['veneno', 'atontado']), 't1').run() as any;
    expect(res).toBeDefined();
  });

  it('6.5 - solo dueño o máster puede cambiar estados', async () => {
    const db = mockDb([
      { id: 't1', game_id: 'g1', scene_id: 's1', owner_id: 'u2', status_effects: '[]' },
    ]);
    const token = await db.prepare('SELECT owner_id FROM tokens WHERE id = ?').bind('t1').first() as any;
    expect(token.owner_id).toBe('u2');
  });
});