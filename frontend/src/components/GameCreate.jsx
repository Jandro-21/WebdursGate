import { useState } from 'react';
import { api } from '../services/api';

export default function GameCreate({ onCreated }) {
  const [name, setName] = useState('');
  const [system, setSystem] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const game = await api.createGame({ name, system });
      onCreated(game.id);
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo crear la partida');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="game-create">
      <h2>Crear partida</h2>
      <form onSubmit={handleSubmit} className="form">
        <label>Nombre de la partida</label>
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Campaña de Alejandro" />
        <label>Sistema de juego (libre)</label>
        <input value={system} onChange={(e) => setSystem(e.target.value)} placeholder="D&D 5e, Pathfinder, Cthulhu..." />
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={loading}>
          {loading ? 'Creando...' : 'Crear partida'}
        </button>
      </form>
    </section>
  );
}