/**
 * Utilidades de tirada de dados (cliente).
 * Nota: el servidor (Worker/Durable Object) es la fuente de verdad y revalida
 * cada tirada; esto solo se usa para previsualizar botones rápidos en el cliente.
 */
const DICE_RE = /^\s*(\d+)?\s*d\s*(\d+)\s*(?:([+-])\s*(\d+))?\s*$/i;

export function parseDice(notation) {
  const m = notation.trim().match(DICE_RE);
  if (!m) return null;
  const count = parseInt(m[1] || '1', 10);
  const sides = parseInt(m[2], 10);
  const op = m[3];
  const mod = parseInt(m[4] || '0', 10);
  if (count < 1 || count > 100 || sides < 2 || sides > 10000) return null;
  return { count, sides, op, modifier: op === '-' ? -mod : mod };
}

export function roll(notation) {
  const parsed = parseDice(notation);
  if (!parsed) throw new Error('Notación inválida. Usa XdY+Z (ej. 2d6+3).');
  const rolls = [];
  let total = 0;
  for (let i = 0; i < parsed.count; i++) {
    const r = Math.floor(Math.random() * parsed.sides) + 1;
    rolls.push(r);
    total += r;
  }
  total += parsed.modifier;
  return { notation, rolls, modifier: parsed.modifier, total };
}

export const QUICK_ROLLS = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100', '2d6', '3d6', '1d20+5'];