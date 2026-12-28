import { useState } from 'react';
import { api } from '../services/api';
import { roll, QUICK_ROLLS } from '../utils/dice';
import { useRoomStore } from '../store/roomStore';

export default function DiceRoller({ gameId }) {
  const [notation, setNotation] = useState('1d20');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const { user, addRoll } = useRoomStore();

  const handleQuick = (n) => {
    setNotation(n);
    handleRoll(n);
  };

  const handleRoll = async (n = notation) => {
    setError('');
    setResult(null);
    try {
      // El servidor es la fuente de verdad: tira y guarda la tirada
      const data = await api.rollDice(gameId, { notation: n, characterSheetId: null });
      setResult(data);
      addRoll(data);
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
        <input value={notation} onChange={(e) => setNotation(e.target.value)} placeholder="1d20+3" />
        <button onClick={handleLocalPreview}>Prever (local)</button>
        <button onClick={handleRoll}>Tirar (servidor)</button>
      </div>
      <div className="quick-rolls">
        {QUICK_ROLLS.map((r) => (
          <button key={r} onClick={() => handleQuick(r)}>{r}</button>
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
    </section>
  );
}