import { describe, it, expect } from 'vitest';
import { roll, parseDice } from '../src/utils/dice';

describe('dados (cliente, solo previsualización)', () => {
  it('parses XdY+Z', () => {
    expect(parseDice('2d6+3')).toEqual({ count: 2, sides: 6, op: '+', modifier: 3 });
    expect(parseDice('1d20-5')).toEqual({ count: 1, sides: 20, op: '-', modifier: -5 });
    expect(parseDice('d100')).toEqual({ count: 1, sides: 100, op: undefined, modifier: 0 });
    expect(parseDice('abc')).toBeNull();
  });

  it('rolls within bounds', () => {
    const r = roll('3d8+2');
    expect(r.rolls).toHaveLength(3);
    expect(r.modifier).toBe(2);
    for (const roll of r.rolls) {
      expect(roll).toBeGreaterThanOrEqual(1);
      expect(roll).toBeLessThanOrEqual(8);
    }
    expect(r.total).toBe(r.rolls.reduce((a, b) => a + b, 0) + 2);
  });

  it('throws on invalid notation', () => {
    expect(() => roll('not dice')).toThrow();
  });
});