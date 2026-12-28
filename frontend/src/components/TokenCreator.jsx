import { useState } from 'react';
import { api } from '../services/api';
import { useRoomStore } from '../store/roomStore';

export default function TokenCreator({ gameId, sceneId }) {
  const { setTokens, user } = useRoomStore();
  const isMaster = user?.role === 'master';
  const [name, setName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [hp, setHp] = useState('20');
  const [maxHp, setMaxHp] = useState('20');
  const [mp, setMp] = useState('10');
  const [maxMp, setMaxMp] = useState('10');
  const [masterOnly, setMasterOnly] = useState(false);
  const [x, setX] = useState('100');
  const [y, setY] = useState('100');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    if (!isMaster) return;
    try {
      const created = await api.createToken(gameId, sceneId, {
        name,
        imageUrl: imageUrl || null,
        hp: parseInt(hp, 10) || 0,
        maxHp: parseInt(maxHp, 10) || 0,
        mp: parseInt(mp, 10) || 0,
        maxMp: parseInt(maxMp, 10) || 0,
        masterOnly,
        x: parseInt(x, 10) || 0,
        y: parseInt(y, 10) || 0,
      });
      // El servidor retorna el token creado; lo agregamos al estado local
      setTokens((prev) => [...prev, created]);
      setName('');
      setImageUrl('');
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo crear el token');
    } finally {
      setLoading(false);
    }
  };

  if (!isMaster) return null;

  return (
    <section className="token-creator">
      <h2>Agregar token</h2>
      {error && <p className="error">{error}</p>}
      <form onSubmit={handleCreate} className="form" style={{ display: 'grid', gap: 8 }}>
        <label>Nombre
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Goblin" />
        </label>
        <label>Imagen (URL de R2)
          <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://r2.dominio.com/token.png" />
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <label>Vida
            <input type="number" value={hp} onChange={(e) => setHp(e.target.value)} placeholder="HP" />
          </label>
          <label>Vida máx.
            <input type="number" value={maxHp} onChange={(e) => setMaxHp(e.target.value)} placeholder="Max HP" />
          </label>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <label>Maná
            <input type="number" value={mp} onChange={(e) => setMp(e.target.value)} placeholder="MP" />
          </label>
          <label>Maná máx.
            <input type="number" value={maxMp} onChange={(e) => setMaxMp(e.target.value)} placeholder="Max MP" />
          </label>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <label>X
            <input type="number" value={x} onChange={(e) => setX(e.target.value)} placeholder="0" />
          </label>
          <label>Y
            <input type="number" value={y} onChange={(e) => setY(e.target.value)} placeholder="0" />
          </label>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '12px' }}>
          <input type="checkbox" checked={masterOnly} onChange={(e) => setMasterOnly(e.target.checked)} />
          Solo máster (invisible a jugadores)
        </label>
        <button type="submit" disabled={loading}>
          {loading ? 'Creando...' : 'Crear token'}
        </button>
        <p style={{ fontSize: '11px', color: '#94a3b8' }}>
          Los jugadores solo pueden mover sus propios tokens. El máster mueve todos.
        </p>
      </form>
    </section>
  );
}