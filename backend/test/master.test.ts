import { describe, it, expect } from 'vitest';
import {
  listFogOfWar, createFogOfWar, revealFogOfWar,
  listLibrary, createLibraryItem, deleteLibraryItem,
  listMasterNotes, createMasterNote, updateMasterNote, deleteMasterNote,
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

describe('extras de máster (épica 7)', () => {
  const now = Math.floor(Date.now() / 1000);

  it('7.1 - crear zona de niebla de guerra', async () => {
    const db = mockDb([
      { id: 'f1', game_id: 'g1', scene_id: 's1', name: 'Cueva oscura', x: 100, y: 100, radius: 60, revealed: 0, created_at: now },
    ]);
    const res = await createFogOfWar(db, 'g1', 's1', 'Cueva oscura', 100, 100, 60, 'u1', true);
    expect(res).toBeDefined();
  });

  it('7.1 - jugador no puede crear niebla de guerra', async () => {
    const db = mockDb([]);
    const res = await createFogOfWar(db, 'g1', 's1', 'Zona', 0, 0, 30, 'u1', false);
    expect(res.error).toBe('no_permission');
    expect(res.status).toBe(403);
  });

  it('7.1 - listar niebla de guerra por escena', async () => {
    const db = mockDb([
      { id: 'f1', game_id: 'g1', scene_id: 's1', name: 'Zona 1', x: 0, y: 0, radius: 40, revealed: 0, created_at: now },
      { id: 'f2', game_id: 'g1', scene_id: 's1', name: 'Zona 2', x: 200, y: 200, radius: 50, revealed: 1, created_at: now },
    ]);
    const { results } = await listFogOfWar(db, 'g1', 's1');
    expect(results.length).toBe(2);
  });

  it('7.1 - revelar niebla de guerra (solo máster)', async () => {
    const db = mockDb([
      { id: 'f1', game_id: 'g1', scene_id: 's1', name: 'Zona', x: 0, y: 0, radius: 40, revealed: 0, created_at: now },
    ]);
    const res = await revealFogOfWar(db, 'g1', 'f1', 'u1', true);
    expect(res).not.toHaveProperty('error');
  });

  it('7.1 - jugador no puede revelar niebla', async () => {
    const db = mockDb([]);
    const res = await revealFogOfWar(db, 'g1', 'f1', 'u1', false);
    expect(res.error).toBe('no_permission');
    expect(res.status).toBe(403);
  });

  it('7.3 - crear ítem de biblioteca', async () => {
    const db = mockDb([
      { id: 'l1', owner_id: 'u1', type: 'map', name: 'Bosque', url: 'https://r2.dominio.com/bosque.png', tags: JSON.stringify(['naturaleza']), created_at: now },
    ]);
    const res = await createLibraryItem(db, 'u1', 'map', 'Bosque', 'https://r2.dominio.com/bosque.png', ['naturaleza']);
    expect(res).toBeDefined();
  });

  it('7.3 - listar biblioteca del usuario', async () => {
    const db = mockDb([
      { id: 'l1', owner_id: 'u1', type: 'map', name: 'Bosque', url: 'https://r2.dominio.com/bosque.png', tags: JSON.stringify(['naturaleza']), created_at: now },
      { id: 'l2', owner_id: 'u1', type: 'token', name: 'Goblin', url: 'https://r2.dominio.com/goblin.png', tags: JSON.stringify(['monstruo']), created_at: now },
    ]);
    const { results } = await listLibrary(db, 'u1');
    expect(results.length).toBe(2);
  });

  it('7.3 - eliminar ítem de biblioteca (dueño)', async () => {
    const db = mockDb([
      { id: 'l1', owner_id: 'u1', type: 'map', name: 'Bosque', url: 'https://r2.dominio.com/bosque.png', tags: JSON.stringify([]), created_at: now },
    ]);
    const res = await deleteLibraryItem(db, 'l1', 'u1');
    expect(res).not.toHaveProperty('error');
  });

  it('7.4 - crear nota privada del máster', async () => {
    const db = mockDb([
      { id: 'n1', game_id: 'g1', title: 'Trampa', content: 'Hay una trampa en la puerta', created_at: now, updated_at: now },
    ]);
    const res = await createMasterNote(db, 'g1', 'Trampa', 'Hay una trampa en la puerta', 'u1', true);
    expect(res).toBeDefined();
  });

  it('7.4 - jugador no puede crear notas del máster', async () => {
    const db = mockDb([]);
    const res = await createMasterNote(db, 'g1', 'Nota', 'Contenido', 'u1', false);
    expect(res.error).toBe('no_permission');
    expect(res.status).toBe(403);
  });

  it('7.4 - listar notas privadas del máster', async () => {
    const db = mockDb([
      { id: 'n1', game_id: 'g1', title: 'Nota 1', content: 'Contenido 1', created_at: now, updated_at: now },
      { id: 'n2', game_id: 'g1', title: 'Nota 2', content: 'Contenido 2', created_at: now, updated_at: now },
    ]);
    const { results } = await listMasterNotes(db, 'g1', 'u1', true);
    expect(results.length).toBe(2);
  });

  it('7.4 - editar y eliminar nota del máster', async () => {
    const db = mockDb([
      { id: 'n1', game_id: 'g1', title: 'Vieja', content: 'Viejo contenido', created_at: now, updated_at: now },
    ]);
    const upd = await updateMasterNote(db, 'g1', 'n1', 'Nueva', 'Nuevo contenido', 'u1', true);
    expect(upd).not.toHaveProperty('error');
    const del = await deleteMasterNote(db, 'g1', 'n1', 'u1', true);
    expect(del).not.toHaveProperty('error');
  });
});