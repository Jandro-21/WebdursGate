import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useRoomStore } from '../store/roomStore';

export default function FogOfWar({ gameId, sceneId }) {
  const { user } = useRoomStore();
  const [fogZones, setFogZones] = useState([]);
  const [error, setError] = useState('');
  const [newName, setNewName] = useState('');
  const [newX, setNewX] = useState('0');
  const [newY, setNewY] = useState('0');
  const [newRadius, setNewRadius] = useState('60');
  const isMaster = user?.role === 'master';

  useEffect(() => {
    if (!sceneId) return;
    api.listFog(gameId, sceneId).then(setFogZones).catch(() => setError('No se pudo cargar la niebla'));
  }, [gameId, sceneId]);

  const createFog = async (e) => {
    e.preventDefault();
    setError('');
    if (!isMaster) return;
    try {
      await api.createFog(gameId, sceneId, {
        name: newName || 'Zona oculta',
        x: parseInt(newX, 10) || 0,
        y: parseInt(newY, 10) || 0,
        radius: parseInt(newRadius, 10) || 60,
      });
      const zones = await api.listFog(gameId, sceneId);
      setFogZones(zones);
      setNewName(''); setNewX('0'); setNewY('0'); setNewRadius('60');
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo crear zona de niebla');
    }
  };

  const revealFog = async (fogId) => {
    if (!isMaster) return;
    try {
      await api.revealFog(gameId, fogId);
      setFogZones((prev) => prev.map((f) => f.id === fogId ? { ...f, revealed: 1 } : f));
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo revelar la zona');
    }
  };

  return (
    <section className="fog-of-war">
      <h2>Niebla de guerra</h2>
      {error && <p className="error">{error}</p>}
      {isMaster && (
        <form onSubmit={createFog} className="form" style={{ display: 'grid', gridTemplateColumns: '1fr auto auto auto', gap: 6, marginBottom: 10 }}>
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nombre zona" />
          <input type="number" value={newX} onChange={(e) => setNewX(e.target.value)} placeholder="X" style={{ width: 50 }} />
          <input type="number" value={newY} onChange={(e) => setNewY(e.target.value)} placeholder="Y" style={{ width: 50 }} />
          <input type="number" value={newRadius} onChange={(e) => setNewRadius(e.target.value)} placeholder="Radio" style={{ width: 50 }} />
          <button type="submit">Agregar zona</button>
        </form>
      )}
      <ul>
        {fogZones.map((f) => (
          <li key={f.id} className={`fog-item ${f.revealed ? 'revealed' : ''}`}>
            <span className="fog-name">{f.name}</span>
            <span className="fog-coords">({f.x}, {f.y}) r={f.radius}</span>
            {f.revealed ? (
              <span style={{ fontSize: '11px', color: '#4ade80' }}>● Revelada</span>
            ) : isMaster ? (
              <button onClick={() => revealFog(f.id)}>Revelar</button>
            ) : (
              <span style={{ fontSize: '11px', color: '#94a3b8' }}>Oculta</span>
            )}
          </li>
        ))}
      </ul>
      {fogZones.length === 0 && <p style={{ fontSize: '11px', color: '#94a3b8' }}>Sin zonas de niebla</p>}
      {!isMaster && (
        <p style={{ fontSize: '11px', color: '#94a3b8' }}>Solo el máster puede gestionar la niebla de guerra</p>
      )}
    </section>
  );
}