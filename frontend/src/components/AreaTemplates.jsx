import { useState } from 'react';

const TEMPLATES = [
  { id: 'circle', name: 'Círculo', icon: '●' },
  { id: 'cone', name: 'Cono', icon: '▲' },
  { id: 'line', name: 'Línea', icon: '─' },
];

export default function AreaTemplates({ gameId, sceneId, onPlaceTemplate }) {
  const [selected, setSelected] = useState(null);
  const [radius, setRadius] = useState(2); // en casillas

  return (
    <section className="area-templates">
      <h2>Plantillas de área</h2>
      <p style={{ fontSize: '11px', color: '#94a3b8', marginBottom: 8 }}>
        Coloca plantillas de efecto sobre el mapa (círculo, cono, línea).
      </p>
      <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
        {TEMPLATES.map((t) => (
          <button
            key={t.id}
            onClick={() => setSelected(t.id)}
            className={selected === t.id ? 'active' : ''}
            style={{
              flex: 1,
              padding: '8px 4px',
              fontSize: '18px',
              background: selected === t.id ? '#3b82f6' : '#1e293b',
              color: selected === t.id ? '#fff' : '#94a3b8',
              border: '1px solid #334155',
              borderRadius: 6,
            }}
          >
            {t.icon}
            <span style={{ display: 'block', fontSize: '10px', marginTop: 2 }}>{t.name}</span>
          </button>
        ))}
      </div>
      {selected === 'circle' || selected === 'cone' ? (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 10 }}>
          <label style={{ fontSize: '11px', color: '#94a3b8' }}>Radio (casillas)</label>
          <input
            type="number"
            min="1"
            max="10"
            value={radius}
            onChange={(e) => setRadius(parseInt(e.target.value, 10))}
            style={{ width: 50 }}
          />
        </div>
      ) : null}
      {selected && (
        <button
          onClick={() => onPlaceTemplate?.({ type: selected, radius })}
          style={{
            width: '100%',
            padding: '8px',
            background: '#6366f1',
            color: '#fff',
            border: 'none',
            borderRadius: 6,
          }}
        >
          Colocar {selected === 'circle' ? 'círculo' : selected === 'cone' ? 'cono' : 'línea'}
        </button>
      )}
      {!selected && (
        <p style={{ fontSize: '11px', color: '#94a3b8' }}>Selecciona una plantilla</p>
      )}
    </section>
  );
}