import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useRoomStore } from '../store/roomStore';

export default function SceneSelector({ gameId }) {
  const { scene, setScene, user } = useRoomStore();
  const [scenes, setScenes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isMaster = user?.role === 'master';

  useEffect(() => {
    api.listScenes(gameId)
      .then(setScenes)
      .catch((err) => setError(err.message || 'No se pudieron cargar las escenas'));
  }, [gameId]);

  const handleActivate = async (sceneId) => {
    if (!isMaster) return;
    setError('');
    setLoading(true);
    try {
      await api.setActiveScene(gameId, sceneId);
      const s = scenes.find((sc) => sc.id === sceneId);
      if (s) setScene(s);
      // Recargar tokens de la nueva escena
      api.listTokens(gameId, sceneId).then((tokens) => {
        useRoomStore.getState().setTokens(tokens);
      });
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo cambiar la escena');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="scene-selector">
      <h2>Escenas</h2>
      {error && <p className="error">{error}</p>}
      <ul>
        {scenes.map((s) => {
          const active = s.id === scene?.id;
          const canActivate = isMaster && !active && !loading;
          return (
            <li key={s.id} className="scene-item">
              <div className="scene-info">
                <strong>{s.name}</strong>
                {active && ' <span className="active">(activa)</span>'}
                {s.mapUrl ? ' • mapa cargado' : ' • sin mapa'}
              </div>
              <div className="scene-actions">
                {canActivate && (
                  <button
                    onClick={() => handleActivate(s.id)}
                    disabled={loading}
                    className="activate"
                  >
                    Activar
                  </button>
                )}
                {isMaster && active && (
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>actual</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {isMaster && (
        <div className="new-scene">
          <label>Nueva escena</label>
          <input
            id="new-scene-name"
            placeholder="Nombre de la escena"
          />
          <button onClick={() => {}}>Crear escena</button>
          <p style={{ fontSize: '11px', color: '#94a3b8' }}>
            La creación de escenas con mapa se habilita tras subir un mapa (R2).
          </p>
        </div>
      )}
    </section>
  );
}