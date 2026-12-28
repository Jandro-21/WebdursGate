import { useState } from 'react';

export default function DrawTool({ gameId, sceneId, onDrawStart, onDrawMove, onDrawEnd }) {
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState('#3b82f6');
  const [width, setWidth] = useState(3);
  const [tool, setTool] = useState('pen'); // pen | erase

  return (
    <section className="draw-tool">
      <h2>Anotaciones (dibujo libre)</h2>
      <p style={{ fontSize: '11px', color: '#94a3b8', marginBottom: 8 }}>
        Dibuja sobre el mapa para marcar zonas o notas temporales.
      </p>
      <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
        <button
          onClick={() => setTool('pen')}
          className={tool === 'pen' ? 'active' : ''}
          style={{ flex: 1, padding: '4px', fontSize: '12px' }}
        >
          Lápiz
        </button>
        <button
          onClick={() => setTool('erase')}
          className={tool === 'erase' ? 'active' : ''}
          style={{ flex: 1, padding: '4px', fontSize: '12px' }}
        >
          Borrar
        </button>
      </div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 8 }}>
        <label style={{ fontSize: '11px', color: '#94a3b8' }}>Color</label>
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          style={{ width: 28, height: 24, border: 'none', cursor: 'pointer' }}
        />
        <label style={{ fontSize: '11px', color: '#94a3b8', marginLeft: 6 }}>Grosor</label>
        <input
          type="range"
          min="1"
          max="10"
          value={width}
          onChange={(e) => setWidth(parseInt(e.target.value, 10))}
          style={{ width: 80 }}
        />
      </div>
      <div style={{ display: 'flex', gap: 6 }}>
        <button
          onClick={() => setIsDrawing(true)}
          disabled={isDrawing}
          style={{ flex: 1, padding: '6px', background: '#10b981', color: '#fff', border: 'none' }}
        >
          {isDrawing ? 'Dibujando...' : 'Activar dibujo'}
        </button>
        <button
          onClick={() => onDrawEnd?.()}
          disabled={!isDrawing}
          style={{ padding: '6px' }}
        >
          Finalizar
        </button>
      </div>
      <div style={{ marginTop: 8, fontSize: '11px', color: '#94a3b8' }}>
        Modo: {tool === 'pen' ? 'Dibujar' : 'Borrar'} • Color: {color} • Grosor: {width}px
      </div>
    </section>
  );
}