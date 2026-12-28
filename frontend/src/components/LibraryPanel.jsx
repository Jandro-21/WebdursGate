import { useState, useEffect } from 'react';
import { api } from '../services/api';

export default function LibraryPanel() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [newType, setNewType] = useState('map');
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newTags, setNewTags] = useState('');

  useEffect(() => {
    api.listLibrary().then(setItems).catch(() => setError('No se pudo cargar la biblioteca'));
  }, []);

  const createItem = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const tags = newTags.split(',').map((t) => t.trim()).filter(Boolean);
      await api.createLibraryItem({ type: newType, name: newName, url: newUrl, tags });
      setItems(await api.listLibrary());
      setNewName(''); setNewUrl(''); setNewTags('');
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo agregar a la biblioteca');
    }
  };

  const deleteItem = async (itemId) => {
    if (!confirm('¿Eliminar este ítem de la biblioteca?')) return;
    try {
      await api.deleteLibraryItem(itemId);
      setItems((prev) => prev.filter((i) => i.id !== itemId));
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo eliminar');
    }
  };

  return (
    <section className="library-panel">
      <h2>Biblioteca (mapas y tokens)</h2>
      {error && <p className="error">{error}</p>}
      <form onSubmit={createItem} className="form" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: 6, marginBottom: 10 }}>
        <select value={newType} onChange={(e) => setNewType(e.target.value)}>
          <option value="map">Mapa</option>
          <option value="token">Token</option>
        </select>
        <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nombre" />
        <input value={newUrl} onChange={(e) => setNewUrl(e.target.value)} placeholder="URL (R2)" />
        <input value={newTags} onChange={(e) => setNewTags(e.target.value)} placeholder="etiquetas, separadas, por, coma" />
        <button type="submit">Agregar</button>
      </form>
      <ul>
        {items.map((i) => (
          <li key={i.id} className="library-item">
            <div className="library-info">
              <strong>{i.name}</strong>
              <span className={`type ${i.type}`}>{i.type}</span>
              {i.tags && i.tags.length > 0 && (
                <span style={{ fontSize: '10px', color: '#94a3b8', marginLeft: 'auto' }}>
                  {typeof i.tags === 'string' ? JSON.parse(i.tags).join(', ') : i.tags.join(', ')}
                </span>
              )}
            </div>
            <div className="library-actions">
              <button onClick={() => deleteItem(i.id)} className="delete">×</button>
            </div>
          </li>
        ))}
      </ul>
      {items.length === 0 && <p style={{ fontSize: '11px', color: '#94a3b8' }}>Biblioteca vacía</p>}
    </section>
  );
}