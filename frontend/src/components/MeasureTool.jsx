import { useState } from 'react';
import { useRoomStore } from '../store/roomStore';

export default function MeasureTool({ gameId, sceneId, gridSize = 40 }) {
  const [pointA, setPointA] = useState(null); // {x, y}
  const [pointB, setPointB] = useState(null);
  const [distance, setDistance] = useState(null);
  const { tokens } = useRoomStore();

  const handleClick = (e, type) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (type === 'A') setPointA({ x, y });
    else setPointB({ x, y });
    if (pointA && type === 'B') {
      const dx = pointB.x - pointA.x;
      const dy = pointB.y - pointA.y;
      const px = Math.sqrt(dx * dx + dy * dy);
      const cells = px / gridSize;
      setDistance({ px: Math.round(px), cells: Math.round(cells * 10) / 10 });
    }
  };

  const reset = () => {
    setPointA(null); setPointB(null); setDistance(null);
  };

  return (
    <section className="measure-tool">
      <h2>Medir distancia</h2>
      <p style={{ fontSize: '11px', color: '#94a3b8', marginBottom: 8 }}>
        Haz clic en dos puntos del tablero para medir la distancia.
      </p>
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          onClick={(e) => handleClick(e, 'A')}
          className={pointA ? 'active' : ''}
          style={{ flex: 1, padding: '6px' }}
        >
          {pointA ? '✓ Punto A' : 'Punto A'}
        </button>
        <button
          onClick={(e) => handleClick(e, 'B')}
          className={pointB ? 'active' : ''}
          style={{ flex: 1, padding: '6px' }}
        >
          {pointB ? '✓ Punto B' : 'Punto B'}
        </button>
        <button onClick={reset} style={{ padding: '6px' }}>Reset</button>
      </div>
      {distance && (
        <div style={{ marginTop: 10, fontSize: '13px', fontWeight: 'bold' }}>
          Distancia: {distance.px} px ≈ {distance.cells} casillas (grid {gridSize}px)
        </div>
      )}
      <div style={{ marginTop: 6, fontSize: '11px', color: '#94a3b8' }}>
        Tokens cercanos: {tokens.length}
      </div>
    </section>
  );
}