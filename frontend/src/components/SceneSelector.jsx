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
      api.listTokens(gameId, sceneId).then((tokens) => {
        useRoomStore.getState().setTokens(tokens);
      });
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo cambiar la escena');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateScene = async (s) => {
    if (!isMaster) return;
    setError('');
    setLoading(true);
    try {
      const updated = await api.updateScene(gameId, s.id, {
        name: s.editName,
        map_url: s.editMapUrl || null,
        grid_size: parseInt(s.editGridSize, 10) || s.grid_size,
        show_grid: s.editShowGrid,
        snap: s.editSnap,
      });
      if (updated.scene) {
        const idx = scenes.findIndex((sc) => sc.id === s.id);
        if (idx >= 0) {
          const next = [...scenes];
          next[idx] = { ...next[idx], ...updated.scene, editing: false };
          setScenes(next);
        }
        if (scene?.id === s.id) setScene(updated.scene);
      }
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo actualizar la escena');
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
          const editing = s.editing;
          return (
            <li key={s.id} className="scene-item">
              {editing ? (
                <div className="scene-edit">
                  <input
                    defaultValue={s.name}
                    ref={(el) => { s.editName = el?.value || s.name; }}
                    placeholder="Nombre"
                  />
                  <input
                    defaultValue={s.map_url || ''}
                    ref={(el) => { s.editMapUrl = el?.value || ''; }}
                    placeholder="URL del mapa (R2)"
                  />
                  <input
                    type="number"
                    defaultValue={s.grid_size}
                    ref={(el) => { s.editGridSize = el?.value || String(s.grid_size); }}
                    min="10"
                    max="200"
                  />
                  <label>
                    <input
                        type="checkbox"
                        defaultChecked={!!s.show_grid}
                        ref={(el) => { s.editShowGrid = el?.checked; }}
                    /> Rejilla
                  </label>
                  <label>
                    <input
                        type="checkbox"
                        defaultChecked={!!s.snap}
                        ref={(el) => { s.editSnap = el?.checked; }}
                    /> Snap
                  </label>
                  <button onClick={() => handleUpdateScene(s)} disabled={loading}>
                    Guardar
                  </button>
                  <button onClick={() => { s.editing = false; setScenes([...scenes]); }} type="button">
                    Cancelar
                  </button>
                </div>
              ) : (
                <div className="scene-info">
                  <strong>{s.name}</strong>
                  {active && ' <span className="active">(activa)</span>'}
                  {s.map_url ? ' • mapa cargado' : ' • sin mapa'}
                  <span style={{ fontSize: '11px', color: '#94a3b8', marginLeft: 'auto' }}>
                    grid {s.grid_size}px {s.show_grid ? '✓' : '✗'} {s.snap ? 'snap' : 'libre'}
                  </span>
                </div>
              )}
              <div className="scene-actions">
                {isMaster && (
                  <>
                    {active && (
                      <span style={{ fontSize: '11px', color: '#94a3b8' }}>actual</span>
                    )}
                    {!active && (
                      <button onClick={() => handleActivate(s.id)} disabled={loading} className="activate">
                        Activar
                      </button>
                    )}
                    <button
                      onClick={() => { s.editing = true; setScenes([...scenes]); }}
                      className="edit"
                    >
                      {editing ? 'Editando…' : 'Editar'}
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {isMaster && (
        <div className="new-scene">
          <p style={{ fontSize: '11px', color: '#94a3b8', marginBottom: 6 }}>
            Usá "Crear partida" para añadir escenas. La subida de archivos a R2 se habilita en la siguiente entrega.
          </p>
        </div>
      )}
    </section>
  );
}