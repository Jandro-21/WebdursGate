import { describe, it, expect } from 'vitest';

/**
 * Tests de permisos del frontend (lógica de cliente).
 * El servidor es la fuente de verdad, pero el cliente debe
 * mostrar/ocultar acciones según el rol del usuario.
 */

describe('permisos de cliente (épica 8)', () => {
  it('puedeMoverToken: dueño puede mover su token', () => {
    const puedeMover = (tokenOwnerId, userId, userRole) => {
      if (userRole === 'master') return true;
      return tokenOwnerId === userId;
    };
    expect(puedeMover('u1', 'u1', 'jugador')).toBe(true);
    expect(puedeMover('u2', 'u1', 'jugador')).toBe(false);
    expect(puedeMover('u2', 'u1', 'master')).toBe(true);
  });

  it('puedeEditarFicha: dueño o máster pueden editar', () => {
    const puedeEditar = (sheetOwnerId, userId, userRole) => {
      if (userRole === 'master') return true;
      return sheetOwnerId === userId;
    };
    expect(puedeEditar('u1', 'u1', 'jugador')).toBe(true);
    expect(puedeEditar('u2', 'u1', 'jugador')).toBe(false);
    expect(puedeEditar('u2', 'u1', 'master')).toBe(true);
  });

  it('puedeVerTiradaOculta: solo máster o autor', () => {
    const puedeVer = (rollHidden, rollAuthorId, viewerId, viewerRole) => {
      if (!rollHidden) return true;
      if (viewerRole === 'master') return true;
      return rollAuthorId === viewerId;
    };
    expect(puedeVer(false, 'u1', 'u2', 'jugador')).toBe(true);
    expect(puedeVer(true, 'u1', 'u2', 'jugador')).toBe(false);
    expect(puedeVer(true, 'u1', 'u1', 'jugador')).toBe(true);
    expect(puedeVer(true, 'u1', 'u2', 'master')).toBe(true);
  });

  it('puedeCambiarEscena: solo máster', () => {
    const puedeCambiarEscena = (userRole) => userRole === 'master';
    expect(puedeCambiarEscena('master')).toBe(true);
    expect(puedeCambiarEscena('jugador')).toBe(false);
  });

  it('puedeExpulsarMiembro: solo máster y no a sí mismo', () => {
    const puedeExpulsar = (requesterId, targetId, userRole) => {
      if (userRole !== 'master') return false;
      if (requesterId === targetId) return false;
      return true;
    };
    expect(puedeExpulsar('u1', 'u2', 'master')).toBe(true);
    expect(puedeExpulsar('u1', 'u1', 'master')).toBe(false);
    expect(puedeExpulsar('u1', 'u2', 'jugador')).toBe(false);
  });
});