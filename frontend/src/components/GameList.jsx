import { useState, useEffect } from 'react';
import { api } from '../services/api';

export default function GameList({ onJoin }) {
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.listGames()
      .then(setGames)
      .catch((err) => setError(err.message || 'No se pudieron cargar las partidas'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="game-list">
      <h2>Mis partidas</h2>
      {loading && <p>Cargando...</p>}
      {error && <p className="error">{error}</p>}
      {!loading && games.length === 0 && <p>No tienes partidas aún. Crea una abajo.</p>}
      <ul>
        {games.map((g) => (
          <li key={g.id} className="game-item">
            <div className="game-info">
              <strong>{g.name}</strong>
              <span className={`role ${g.role || 'jugador'}`}>{g.role || 'jugador'}</span>
              <span className="system">{g.system || '—'}</span>
            </div>
            <button onClick={() => onJoin(g.id)}>Entrar</button>
          </li>
        ))}
      </ul>
    </section>
  );
}