import { useState } from 'react';
import { api } from '../services/api';
import { useRoomStore } from '../store/roomStore';

const STATUS_ICONS = {
  veneno: '☠',
  atontado: '🌀',
  cegado: '👁‍🗨',
  paralizado: '❄',
  lento: '🐌',
  rapido: '⚡',
  invisible: '👻',
  concentration: '🎯',
  muerte: '💀',
};

export default function TokenStatus({ gameId, sceneId, token }) {
  const { user } = useRoomStore();
  const [statusEffects, setStatusEffects] = useState(token?.status_effects ? JSON.parse(token.status_effects) : []);
  const [editing, setEditing] = useState(false);
  const [newStatus, setNewStatus] = useState('');
  const [error, setError] = useState('');
  const isMaster = user?.role === 'master';
  const isOwner = token?.ownerId === user?.id;

  const canEdit = isMaster || isOwner;

  const toggleStatus = (status) => {
    setStatusEffects((prev) => prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status]);
  };

  const saveStatus = async () => {
    setError('');
    try {
      await api.updateTokenStatus(gameId, sceneId, token.id, statusEffects);
      setEditing(false);
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo guardar estados');
    }
  };

  const addCustomStatus = (e) => {
    e.preventDefault();
    if (!newStatus.trim()) return;
    setStatusEffects((prev) => [...prev, newStatus.trim()]);
    setNewStatus('');
  };

  return (
    <div className="token-status">
      <h3>Estado: {token?.name}</h3>
      {error && <p className="error">{error}</p>}
      <div className="status-badges">
        {statusEffects.map((s) => (
          <span key={s} className="status-badge">
            {STATUS_ICONS[s] || '•'} {s}
          </span>
        ))}
        {statusEffects.length === 0 && <span style={{ fontSize: '11px', color: '#94a3b8' }}>Sin estados</span>}
      </div>
      {canEdit && !editing && (
        <button onClick={() => setEditing(true)}>Editar estados</button>
      )}
      {canEdit && editing && (
        <div className="status-editor">
          {statusEffects.map((s) => (
            <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <button onClick={() => toggleStatus(s)} className="remove-status">×</button>
              <span>{STATUS_ICONS[s] || '•'} {s}</span>
            </div>
          ))}
          <form onSubmit={addCustomStatus} style={{ display: 'flex', gap: 4 }}>
            <input
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              placeholder="Nuevo estado"
              style={{ flex: 1, fontSize: '12px' }}
            />
            <button type="submit">Agregar</button>
          </form>
          <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
            <button onClick={saveStatus}>Guardar</button>
            <button type="button" onClick={() => setEditing(false)}>Cancelar</button>
          </div>
        </div>
      )}
      {!canEdit && (
        <p style={{ fontSize: '11px', color: '#94a3b8' }}>Solo lectura</p>
      )}
    </div>
  );
}