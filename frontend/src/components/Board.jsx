import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Stage, Layer, Rect, Image, Text, Group, Line, Circle } from 'react-konva';
import { useRoomStore } from '../store/roomStore';
import { api } from '../services/api';
import { send } from '../services/ws';
import { screenToWorld, snapToGrid } from '../utils/coords';

const GRID_COLOR = '#e5e7eb';
const GRID_LINE = 1;
const MAP_TILES = 25; // cuántas casillas de rejilla se dibujan a cada lado

/**
 * Tablero compartido: escena de Konva con rejilla, cámara (zoom/pan) y tokens.
 * Las posiciones de los tokens se sincronizan vía WebSocket (Durable Object).
 * El cliente aplica lo que el servidor reenvía; el movimiento local se envía
 * como intención y el servidor valida permisos antes de difundir.
 */
export default function Board() {
  const { scene, tokens, user, game, updateToken } = useRoomStore();
  const stageRef = useRef(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });

  const width = window.innerWidth;
  const height = window.innerHeight;

  const gridSize = scene?.gridSize ?? 40;
  const showGrid = scene?.showGrid !== false;
  const snap = scene?.snap !== false;
  const isMaster = game?.masterId === user?.id;

  // Centrar cámara al montar / cambiar de escena
  useEffect(() => {
    if (!scene) return;
    setTransform({ x: width / 2, y: height / 2, scale: 1 });
  }, [scene, width, height]);

  // Actualizar configuración de rejilla en el servidor (solo máster)
  const updateSceneConfig = useCallback(async (patch) => {
    if (!isMaster) return;
    try {
      await api.updateScene(String(scene?.id), patch);
    } catch {
      // el servidor ya respondió con el error; se ignora en UI
    }
  }, [isMaster, scene?.id]);

  // Mover token: arrastre local inmediato + intención al servidor.
  // Si snap está activo, la posición final se ajusta al grid más cercano.
  const onDragEnd = useCallback((e) => {
    const token = e.target;
    if (!token || !token.id()) return;
    let x = token.x();
    let y = token.y();
    if (snap) {
      x = snapToGrid(x, gridSize);
      y = snapToGrid(y, gridSize);
      token.position({ x, y });
    }
    const rx = Math.round(x / 10) * 10;
    const ry = Math.round(y / 10) * 10;
    updateToken(token.id(), { x: rx, y: ry });
    send({ type: 'token:move', tokenId: token.id(), x: rx, y: ry });
  }, [updateToken, snap, gridSize]);

  const dragBounds = {
    x: [0, gridSize * MAP_TILES],
    y: [0, gridSize * MAP_TILES],
  };

  return (
    <div className="board-wrapper" style={{ width, height, position: 'relative', overflow: 'hidden', background: '#111827' }}>
      <Stage
        ref={stageRef}
        width={width}
        height={height}
        x={transform.x}
        y={transform.y}
        scaleX={transform.scale}
        scaleY={transform.scale}
        draggable
        onWheel={(e) => {
          e.evt.preventDefault();
          const delta = -e.evt.deltaY * 0.001;
          const newScale = Math.min(Math.max(transform.scale + delta, 0.4), 3);
          // Hacer zoom hacia la posición del cursor
          const mouseX = e.evt.clientX;
          const mouseY = e.evt.clientY;
          const before = screenToWorld(mouseX, mouseY, transform);
          setTransform((t) => ({
            ...t,
            scale: newScale,
            x: mouseX - before.x * newScale,
            y: mouseY - before.y * newScale,
          }));
        }}
        onDragEnd={(e) => {
          const stage = e.target;
          setTransform((t) => ({ ...t, x: stage.x(), y: stage.y() }));
        }}
      >
        <Layer>
          {/* Fondo del mapa */}
          {scene?.mapUrl && (
            <Image
              image={new Image()}
              x={0}
              y={0}
              width={gridSize * MAP_TILES}
              height={gridSize * MAP_TILES}
              onLoad={(e) => { e.target.image.src = scene.mapUrl; }}
            />
          )}

          {/* Rejilla configurable */}
          {showGrid && (
            <>
              {[...Array(MAP_TILES + 1)].map((_, i) => (
                <React.Fragment key={`v${i}`}>
                  <Line
                    points={[i * gridSize, 0, i * gridSize, gridSize * MAP_TILES]}
                    stroke={GRID_COLOR}
                    strokeWidth={GRID_LINE}
                  />
                  <Line
                    points={[0, i * gridSize, gridSize * MAP_TILES, i * gridSize]}
                    stroke={GRID_COLOR}
                    strokeWidth={GRID_LINE}
                  />
                </React.Fragment>
              ))}
            </>
          )}

          {/* Tokens */}
          {tokens.map((t) => {
            const isMine = t.ownerId === user?.id;
            const canMove = isMine || isMaster;
            return (
              <Group
                key={t.id}
                x={t.x}
                y={t.y}
                draggable={canMove}
                dragBoundFunc={(pos) => ({
                  x: Math.min(Math.max(pos.x, dragBounds.x[0]), dragBounds.x[1]),
                  y: Math.min(Math.max(pos.y, dragBounds.y[0]), dragBounds.y[1]),
                })}
                onDragEnd={onDragEnd}
              >
                {t.imageUrl && (
                  <Image
                    image={new Image()}
                    x={-30}
                    y={-40}
                    width={60}
                    height={60}
                    onLoad={(e) => { e.target.image.src = t.imageUrl; }}
                  />
                )}
                <Rect x={-30} y={-40} width={60} height={10} fill="rgba(0,0,0,0.4)" />
                {t.hp !== undefined && (
                  <Rect
                    x={-30}
                    y={-40}
                    width={(t.hp / t.maxHp) * 60 || 0}
                    height={10}
                    fill="#ef4444"
                    cornerRadius={2}
                  />
                )}
                {t.mp !== undefined && (
                  <Rect
                    x={-30}
                    y={-30}
                    width={(t.mp / t.maxMp) * 60 || 0}
                    height={6}
                    fill="#3b82f6"
                    cornerRadius={2}
                  />
                )}
                <Text
                  x={-30}
                  y={22}
                  text={t.name}
                  fill="#fff"
                  fontSize={12}
                  align="center"
                  width={60}
                  listening={false}
                />
                {t.masterOnly && (
                  <Circle x={25} y={-35} radius={6} fill="#f59e0b" stroke="#fff" strokeWidth={1} listening={false} />
                )}
                {!canMove && (
                  <Circle x={-25} y={-35} radius={6} fill="#ef4444" stroke="#fff" strokeWidth={1} listening={false} />
                )}
              </Group>
            );
          })}
        </Layer>
      </Stage>

      {/* Controles de cámara y rejilla */}
      <div className="board-controls">
        <button title="Acercar" onClick={() => setTransform((t) => ({ ...t, scale: Math.min(t.scale + 0.2, 3) }))}>+</button>
        <button title="Alejar" onClick={() => setTransform((t) => ({ ...t, scale: Math.max(t.scale - 0.2, 0.4) }))}>−</button>
        <button title="Centrar" onClick={() => setTransform({ x: width / 2, y: height / 2, scale: transform.scale })}>↱</button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 12 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '12px', color: '#94a3b8' }}>
            <input
              type="checkbox"
              checked={showGrid}
              onChange={(e) => updateSceneConfig({ show_grid: e.target.checked })}
            />
            Rejilla
          </label>
          <label style={{ fontSize: '12px', color: '#94a3b8', marginLeft: 6 }}>
            Tamaño:
            <input
              type="number"
              value={gridSize}
              onChange={(e) => updateSceneConfig({ grid_size: parseInt(e.target.value, 10) })}
              min="10"
              max="200"
              step="5"
              style={{ width: 50, fontSize: '12px' }}
              disabled={!isMaster}
            />
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '12px', color: '#94a3b8', marginLeft: 6 }}>
            <input
              type="checkbox"
              checked={snap}
              onChange={(e) => updateSceneConfig({ snap: e.target.checked })}
              disabled={!isMaster}
            />
            Snap
          </label>
        </div>
      </div>
    </div>
  );
}