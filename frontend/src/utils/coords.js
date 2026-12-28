/**
 * Conversión entre coordenadas de pantalla (píxeles del canvas) y
 * coordenadas del mundo del tablero (casillas de la rejilla), teniendo en
 * cuenta la cámara (posición x/y y escala/zoom).
 *
 * Las coordenadas del mundo son la "verdad": los tokens se guardan y mueven
 * en el sistema de coordenadas del mundo, nunca en píxeles de pantalla.
 */
export function screenToWorld(screenX, screenY, cam) {
  return {
    x: (screenX - cam.x) / cam.scale,
    y: (screenY - cam.y) / cam.scale,
  };
}

export function worldToScreen(worldX, worldY, cam) {
  return {
    x: cam.x + worldX * cam.scale,
    y: cam.y + worldY * cam.scale,
  };
}

export function snapToGrid(value, gridSize) {
  return Math.round(value / gridSize) * gridSize || 0;
}