import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { roll, QUICK_ROLLS } from '../utils/dice';
import { useRoomStore } from '../store/roomStore';
import { subscribe, send } from '../services/ws';

export default function DiceRoller({ gameId }) {
  const [notation, setNotation] = useState('1d20');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [hidden, setHidden] = useState(false);
  const { user, rolls, addRoll, addMessage } = useRoomStore();
  const isMaster = user?.role === 'master';

  // Recibir tiradas en tiempo real vía WebSocket
  useEffect(() => {
    const unsub = subscribe('roll', (msg) => {
      addRoll(msg.roll);
      addMessage(msg.message);
    });
    return unsub;
  }, []);

  const handleRoll = async (n = notation) => {
    setError('');
    setResult(null);
    try {
      // El servidor es la fuente de verdad: tira y guarda la tirada
      const data = await api.rollDice(gameId, { notation: n, hidden: hidden && isMaster });
      setResult(data);
      // addRoll se hace vía WebSocket cuando el servidor la difunde
    } catch (err) {
      setError(err.data?.error || err.message || 'Tirada fallida');
    }
  };

  const handleLocalPreview = () => {
    try {
      setResult(roll(notation));
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <section className="dice-roller">
      <h2>Dados</h2>
      <div className="dice-input">
        <input
          value={notation}
          onChange={(e) => setNotation(e.target.value)}
          placeholder="1d20+3"
        />
        <button onClick={handleLocalPreview}>Prever (local)</button>
        <button onClick={handleRoll}>Tirar (servidor)</button>
        {isMaster && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '12px', marginLeft: 8 }}>
            <input
              type="checkbox"
              checked={hidden}
              onChange={(e) => setHidden(e.target.checked)}
            />
            Oculta (solo máster)
          </label>
        )}
      </div>
      <div className="quick-rolls">
        {QUICK_ROLLS.map((r) => (
          <button key={r} onClick={() => { setNotation(r); handleRoll(r); }}>{r}</button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
      {result && (
        <div className="dice-result">
          <strong>{result.notation}</strong> → {result.total}
          {result.rolls?.length && <span> ({result.rolls.join(', ')})</span>}
          {result.modifier && <span> {result.modifier > 0 ? '+' : ''}{result.modifier}</span>}
        </div>
      )}
      <div className="rolls-history">
        <h3>Tiradas de la mesa</h3>
        <ul>
          {(rolls || []).slice().reverse().map((r) => (
            <li key={r.id} className={`roll-item ${r.hidden ? 'hidden' : ''}`}>
              <span className="author">{r.author_name || '—'}</span>
              <span className="notation">{r.notation}</span>
              <span className="total">= {r.total}</span>
              {r.hidden && <span className="hidden-badge">OCULTA</span>}
              <span className="time">
                {new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}