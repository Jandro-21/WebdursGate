import { describe, it, expect } from 'vitest';
import { updateToken, deleteToken } from '../src/db';

/**
 * Mock de D1: prepara sentencias y simula primero()/run().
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

describe('token permissions (server)', () => {
  it('allows owner to move their own token', async () => {
    const db = mockDb([{ id: 't1', owner_id: 'u1' }]);
    const res = await updateToken(db, 'g1', 's1', 't1', { x: 10, y: 20 }, 'u1', false);
    expect(res).not.toHaveProperty('error');
  });

  it('rejects non-owner moving another player token', async () => {
    const db = mockDb([{ id: 't1', owner_id: 'u2' }]);
    const res = await updateToken(db, 'g1', 's1', 't1', { x: 10 }, 'u1', false);
    expect(res.error).toBe('no_permission');
    expect(res.status).toBe(403);
  });

  it('allows master to move any token', async () => {
    const db = mockDb([{ id: 't1', owner_id: 'u2' }]);
    const res = await updateToken(db, 'g1', 's1', 't1', { x: 10, y: 20 }, 'u1', true);
    expect(res).not.toHaveProperty('error');
  });

  it('rejects non-master deleting another player token', async () => {
    const db = mockDb([{ owner_id: 'u2' }]);
    const res = await deleteToken(db, 'g1', 's1', 't1', 'u1', false);
    expect(res.error).toBe('no_permission');
    expect(res.status).toBe(403);
  });
});