import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useRoomStore } from '../store/roomStore';
import { subscribe, send } from '../services/ws';

export default function InitiativeTracker({ gameId }) {
  const [initiative, setInitiative] = useState([]);
  const [currentTurn, setCurrentTurn] = useState(null);
  const [newTokenId, setNewTokenId] = useState('');
  const [newName, setNewName] = useState('');
  const [newValue, setNewValue] = useState('0');
  const [error, setError] = useState('');
  const { user, tokens, addMessage } = useRoomStore();
  const isMaster = user?.role === 'master';

  useEffect(() => {
    api.listInitiative(gameId).then((res) => {
      const mapped = res.map((i) => ({
        id: i.id, tokenId: i.tokenId, name: i.name, initiativeValue: i.initiativeValue,
        turnOrder: i.turnOrder, tokenName: i.tokenName, ownerId: i.ownerId,
      }));
      setInitiative(mapped.sort((a, b) => a.turnOrder - b.turnOrder));
      setCurrentTurn(mapped.length ? mapped[0] : null);
    }).catch(() => setError('No se pudo cargar la iniciativa'));
  }, [gameId]);

  // Recibir cambios de iniciativa en tiempo real
  useEffect(() => {
    const unsub = subscribe('initiative:updated', (msg) => {
      setInitiative(msg.initiative || []);
      setCurrentTurn(msg.current_turn || null);
      addMessage(msg.message || { content: 'Se actualizó la iniciativa', type: 'system' });
    });
    return unsub;
  }, [addMessage]);

  const addToInitiative = async (e) => {
    e.preventDefault();
    setError('');
    if (!newTokenId) return;
    try {
      await api.setInitiative(gameId, {
        tokenId: newTokenId,
        name: newName || 'Token',
        initiativeValue: parseInt(newValue, 10) || 0,
      });
      setNewTokenId(''); setNewName(''); setNewValue('0');
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo agregar a la iniciativa');
    }
  };

  const removeFromInitiative = async (tokenId) => {
    try {
      await api.removeInitiative(gameId, tokenId);
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo remover');
    }
  };

  const advanceTurn = async () => {
    if (!isMaster) return;
    try {
      await api.nextTurn(gameId);
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo avanzar turno');
    }
  };

  const tokenOptions = tokens.filter((t) => !initiative.some((i) => i.tokenId === t.id));

  return (
    <section className="initiative-tracker">
      <h2>Iniciativa / Turnos</h2>
      {error && <p className="error">{error}</p>}
      <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <span style={{ fontSize: '11px', color: '#94a3b8' }}>Turno actual:</span>
        <span style={{ fontWeight: 'bold', color: '#60a5fa' }}>
          {currentTurn?.name || '—'}
        </span>
        {isMaster && (
          <button onClick={advanceTurn} style={{ marginLeft: 'auto' }}>
            Siguiente turno ⏭
          </button>
        )}
      </div>
      {isMaster && (
        <form onSubmit={addToInitiative} className="form" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto auto', gap: 6, marginBottom: 10 }}>
          <select value={newTokenId} onChange={(e) => setNewTokenId(e.target.value)} required>
            <option value="">Token</option>
            {tokenOptions.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nombre" />
          <input type="number" value={newValue} onChange={(e) => setNewValue(e.target.value)} placeholder="Valor" />
          <button type="submit">Agregar</button>
        </form>
      )}
      <ul>
        {initiative.map((i) => (
          <li key={i.id} className={`initiative-item ${currentTurn?.id === i.id ? 'current' : ''}`}>
            <span className="initiative-name">{i.name}</span>
            <span className="initiative-value">{i.initiativeValue}</span>
            <span className="initiative-order">{i.turnOrder + 1}</span>
            {isMaster && (
              <button onClick={() => removeFromInitiative(i.tokenId)} className="remove">×</button>
            )}
          </li>
        ))}
      </ul>
      {initiative.length === 0 && <p style={{ fontSize: '11px', color: '#94a3b8' }}>Sin iniciativa configurada</p>}
    </section>
  );
}