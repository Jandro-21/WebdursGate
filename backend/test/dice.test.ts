import { describe, it, expect } from 'vitest';
import { rollDice, parseDice } from '../src/dice';

describe('dados (servidor)', () => {
  it('parses XdY+Z', () => {
    expect(parseDice('2d6+3')).toEqual({ count: 2, sides: 6, modifier: 3 });
    expect(parseDice('1d20-5')).toEqual({ count: 1, sides: 20, modifier: -5 });
    expect(parseDice('d100')).toEqual({ count: 1, sides: 100, modifier: 0 });
    expect(parseDice('d4')).toEqual({ count: 1, sides: 4, modifier: 0 });
    expect(parseDice('abc')).toBeNull();
  });

  it('rolls within bounds', () => {
    const r = rollDice('3d8+2')!;
    expect(r.notation).toBe('3d8+2');
    expect(r.rolls).toHaveLength(3);
    expect(r.modifier).toBe(2);
    for (const roll of r.rolls) expect(roll).toBeGreaterThanOrEqual(1);
    for (const roll of r.rolls) expect(roll).toBeLessThanOrEqual(8);
    expect(r.total).toBe(r.rolls.reduce((a, b) => a + b, 0) + 2);
  });

  it('rejects invalid notation', () => {
    expect(rollDice('not dice')).toBeNull();
    expect(rollDice('d1')).toBeNull();
  });

  it('respects MAX_COUNT / MAX_SIDES caps', () => {
    const capped = rollDice('9999d6')!;
    expect(capped.rolls).toHaveLength(100);
    const big = rollDice('1d99999')!;
    expect(big.rolls[0]).toBeLessThanOrEqual(10_000);
  });
});