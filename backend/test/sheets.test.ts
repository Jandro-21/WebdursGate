import { describe, it, expect } from 'vitest';
import { createSheet, updateSheet, deleteSheet, linkSheetToToken, listSheets } from '../src/db';

/**
 * Mock de D1 para fichas (sheets) y tokens.
 */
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

describe('fichas (épica 5)', () => {
  const now = Math.floor(Date.now() / 1000);

  it('5.1 - crear ficha con atributos clave/valor', async () => {
    const db = mockDb([
      {
        id: 's1', game_id: 'g1', owner_id: 'u1', name: 'Guerrero',
        attributes: JSON.stringify({ Fuerza: '1d8+2', Destreza: '1d6', Vida: '20' }),
        created_at: now, updated_at: now,
      },
    ]);
    const res = await createSheet(db, 'g1', 'u1', 'Guerrero', { Fuerza: '1d8+2', Destreza: '1d6', Vida: '20' });
    expect(res).toBeDefined();
  });

  it('5.2 - dueño puede editar su ficha', async () => {
    const db = mockDb([
      { id: 's1', game_id: 'g1', owner_id: 'u1', name: 'Guerrero', attributes: '{}', updated_at: now },
    ]);
    const res = await updateSheet(db, 'g1', 's1', 'u1', false, { attributes: { Fuerza: '1d10' } });
    expect(res).not.toHaveProperty('error');
  });

  it('5.2 - jugador no dueño NO puede editar ficha ajena (solo lectura)', async () => {
    const db = mockDb([
      { id: 's1', game_id: 'g1', owner_id: 'u2', name: 'Guerrero', attributes: '{}', updated_at: now },
    ]);
    const res = await updateSheet(db, 'g1', 's1', 'u1', false, { attributes: { Fuerza: '1d10' } });
    expect(res.error).toBe('no_permission');
    expect(res.status).toBe(403);
  });

  it('5.2 - máster puede editar cualquier ficha', async () => {
    const db = mockDb([
      { id: 's1', game_id: 'g1', owner_id: 'u2', name: 'Guerrero', attributes: '{}', updated_at: now },
    ]);
    const res = await updateSheet(db, 'g1', 's1', 'u1', true, { attributes: { Fuerza: '1d10' } });
    expect(res).not.toHaveProperty('error');
  });

  it('5.3 - enlazar ficha a token', async () => {
    const db = mockDb([
      { id: 't1', game_id: 'g1', owner_id: 'u1', sheet_id: null },
    ]);
    const res = await linkSheetToToken(db, 'g1', 's1', 't1', 'u1', false);
    expect(res).not.toHaveProperty('error');
  });

  it('5.3 - no dueño no puede enlazar ficha a token ajeno', async () => {
    const db = mockDb([
      { id: 't1', game_id: 'g1', owner_id: 'u2', sheet_id: null },
    ]);
    const res = await linkSheetToToken(db, 'g1', 's1', 't1', 'u1', false);
    expect(res.error).toBe('no_permission');
    expect(res.status).toBe(403);
  });

  it('5.4 - listar fichas de una partida', async () => {
    const db = mockDb([
      { id: 's1', game_id: 'g1', owner_id: 'u1', name: 'Guerrero', attributes: '{}', created_at: now },
      { id: 's2', game_id: 'g1', owner_id: 'u2', name: 'Mago', attributes: '{}', created_at: now },
    ]);
    const { results } = await listSheets(db, 'g1');
    expect(results.length).toBe(2);
  });

  it('5.4 - eliminar ficha (dueño)', async () => {
    const db = mockDb([
      { id: 's1', game_id: 'g1', owner_id: 'u1', name: 'Guerrero', attributes: '{}' },
    ]);
    const res = await deleteSheet(db, 'g1', 's1', 'u1', false);
    expect(res).not.toHaveProperty('error');
  });
});