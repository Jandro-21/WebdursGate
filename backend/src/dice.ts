/**
 * Lógica de dados del servidor (fuente de verdad).
 * Notación XdY+Z, con límites para evitar abusos. Devuelve tiradas individuales
 * y el total, para que el cliente no pueda "trucar" desde el frontend.
 */
const MAX_COUNT = 100;
const MAX_SIDES = 10_000;

const DICE_RE = /^\s*(\d+)?\s*d\s*(\d+)\s*(?:([+-])\s*(\d+))?\s*$/i;

export interface DiceRoll {
  notation: string;
  rolls: number[];
  modifier: number;
  total: number;
}

export function parseDice(notation: string): { count: number; sides: number; modifier: number } | null {
  const m = notation.trim().match(DICE_RE);
  if (!m) return null;
  const count = Math.min(parseInt(m[1] || '1', 10), MAX_COUNT);
  const sides = Math.min(parseInt(m[2], 10), MAX_SIDES);
  if (count < 1 || sides < 2) return null;
  const op = m[3];
  const mod = parseInt(m[4] || '0', 10);
  return { count, sides, modifier: op === '-' ? -mod : mod };
}

export function rollDice(notation: string): DiceRoll | null {
  const parsed = parseDice(notation);
  if (!parsed) return null;
  const rolls: number[] = [];
  let total = 0;
  for (let i = 0; i < parsed.count; i++) {
    const r = Math.floor(crypto.getRandomValues(new Uint32Array(1))[0] / 0xffffffff * parsed.sides) + 1;
    rolls.push(r);
    total += r;
  }
  total += parsed.modifier;
  return { notation, rolls, modifier: parsed.modifier, total };
}

export const QUICK_ROLLS = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100', '2d6', '3d6', '1d20+5'];