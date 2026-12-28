import { describe, it, expect } from 'vitest';
import { screenToWorld, worldToScreen, snapToGrid } from '../src/utils/coords';

describe('coordenadas pantalla <-> mundo', () => {
  const cam = { x: 100, y: 100, scale: 2 };

  it('screenToWorld convierte píxeles a mundo', () => {
    expect(screenToWorld(300, 300, cam)).toEqual({ x: 100, y: 100 });
    expect(screenToWorld(100, 100, cam)).toEqual({ x: 0, y: 0 });
  });

  it('worldToScreen convierte mundo a píxeles', () => {
    expect(worldToScreen(100, 100, cam)).toEqual({ x: 300, y: 300 });
    expect(worldToScreen(0, 0, cam)).toEqual({ x: 100, y: 100 });
  });

  it('round trip screen -> world -> screen es identidad', () => {
    const sx = 500, sy = 700;
    const w = screenToWorld(sx, sy, cam);
    const back = worldToScreen(w.x, w.y, cam);
    expect(back.x).toBeCloseTo(sx);
    expect(back.y).toBeCloseTo(sy);
  });

  it('snapToGrid ajusta al múltiplo más cercano del grid', () => {
    expect(snapToGrid(37, 40)).toBe(40);
    expect(snapToGrid(32, 40)).toBe(40);
    expect(snapToGrid(30, 40)).toBe(40);
    expect(snapToGrid(19, 40)).toBe(0);
    expect(snapToGrid(0, 40)).toEqual(0);
    expect(snapToGrid(-5, 40)).toEqual(0);
  });
});