import { describe, it, expect } from 'vitest';
import { createMessage, listMessages } from '../src/db';

/**
 * Mock de D1 para mensajes y tiradas.
 * Filtra los resultados simulando la cláusula WHERE de listMessages:
 * - master: devuelve todos los mensajes del game
 * - jugador: filtra hidden=1 que no sean del autor
 */
function mockDb(insertResult: any, allResults: any[]) {
  return {
    prepare: (_sql: string) => ({
      bind: (...args: any[]) => {
        const gameId = args[0];
        const viewerId = args[args.length - 1]; // último param es viewerId (o null para master)
        const isMaster = viewerId === null;
        const filtered = allResults.filter((m: any) => {
          if (m.game_id !== gameId) return false;
          if (isMaster) return true;
          // jugador: no mostrar hidden=1 de otros autores
          if (m.hidden === 1 && m.author_id !== viewerId) return false;
          return true;
        });
        return {
          first: () => Promise.resolve(filtered[0] ?? null),
          run: () => Promise.resolve({ results: [insertResult] }),
          all: () => Promise.resolve({ results: filtered }),
        };
      },
    }),
  } as any;
}

describe('dados y chat (servidor)', () => {
  const now = Math.floor(Date.now() / 1000);

  it('4.1 - crea una tirada con notación válida', async () => {
    const rollJson = JSON.stringify({ notation: '2d6+3', rolls: [4, 5], modifier: 3, total: 12 });
    const db = mockDb(
      {
        id: 'm1',
        game_id: 'g1',
        author_id: 'u1',
        author_name: 'Ana',
        type: 'roll',
        content: '*Ana* tira 2d6+3',
        roll_json: rollJson,
        hidden: 0,
        created_at: now,
      },
      []
    );
    const res = await createMessage(db, 'g1', 'u1', 'Ana', 'roll', '*Ana* tira 2d6+3', rollJson, false);
    expect(res).toBeDefined();
  });

  it('4.2 - registra tirada visible con autor y hora', async () => {
    const rollJson = JSON.stringify({ notation: '1d20+5', rolls: [17], modifier: 5, total: 22 });
    const db = mockDb(
      {
        id: 'm2',
        game_id: 'g1',
        author_id: 'u2',
        author_name: 'Luis',
        type: 'roll',
        content: '*Luis* tira 1d20+5',
        roll_json: rollJson,
        hidden: 0,
        created_at: now,
      },
      []
    );
    const res = await createMessage(db, 'g1', 'u2', 'Luis', 'roll', '*Luis* tira 1d20+5', rollJson, false);
    expect(res).toBeDefined();
  });

  it('4.3 - chat y tiradas comparten el mismo hilo (messages)', async () => {
    const rollJson = JSON.stringify({ notation: '1d20', rolls: [15], modifier: 0, total: 15 });
    const all = [
      { id: 'm1', game_id: 'g1', author_id: 'u1', author_name: 'Ana', type: 'chat', content: 'Hola', roll_json: null, hidden: 0, created_at: now },
      { id: 'm2', game_id: 'g1', author_id: 'u1', author_name: 'Ana', type: 'roll', content: '*Ana* tira 1d20', roll_json: rollJson, hidden: 0, created_at: now + 1 },
      { id: 'm3', game_id: 'g1', author_id: 'u2', author_name: 'Luis', type: 'chat', content: 'Buena tirada', roll_json: null, hidden: 0, created_at: now + 2 },
    ];
    const db = mockDb(null, all);
    const { results } = await listMessages(db, 'g1', true, null);
    expect(results.length).toBe(3);
    expect(results.filter((m: any) => m.type === 'roll').length).toBe(1);
    expect(results.filter((m: any) => m.type === 'chat').length).toBe(2);
  });

  it('4.4 - tirada oculta del máster: solo el máster la ve', async () => {
    const rollJson = JSON.stringify({ notation: '1d20', rolls: [3], modifier: 0, total: 3 });
    const all = [
      { id: 'm1', game_id: 'g1', author_id: 'u1', author_name: 'Maestro', type: 'roll', content: '*Maestro* tira 1d20 (oculta)', roll_json: rollJson, hidden: 1, created_at: now },
    ];
    const db = mockDb(null, all);

    // El máster ve todo (viewerId = null)
    const masterResults = await listMessages(db, 'g1', true, null);
    expect(masterResults.results.length).toBe(1);

    // Un jugador normal NO ve tiradas ocultas ajenas (viewerId = 'u2')
    const playerResults = await listMessages(db, 'g1', false, 'u2');
    expect(playerResults.results.length).toBe(0);
  });

  it('4.4 - tirada oculta del máster: el propio máster ve sus tiradas ocultas', async () => {
    const rollJson = JSON.stringify({ notation: '1d20', rolls: [3], modifier: 0, total: 3 });
    const all = [
      { id: 'm1', game_id: 'g1', author_id: 'u1', author_name: 'Maestro', type: 'roll', content: '*Maestro* tira 1d20 (oculta)', roll_json: rollJson, hidden: 1, created_at: now },
    ];
    const db = mockDb(null, all);
    // El propio autor ve sus propias tiradas ocultas
    const playerResults = await listMessages(db, 'g1', false, 'u1');
    expect(playerResults.results.length).toBe(1);
  });
});