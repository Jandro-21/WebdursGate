import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useRoomStore } from '../store/roomStore';

export default function MasterNotes({ gameId }) {
  const { user } = useRoomStore();
  const [notes, setNotes] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [error, setError] = useState('');
  const isMaster = user?.role === 'master';

  useEffect(() => {
    if (!isMaster) return;
    api.listMasterNotes(gameId).then(setNotes).catch(() => setError('No se pudieron cargar las notas'));
  }, [gameId, isMaster]);

  const createNote = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.createMasterNote(gameId, { title: newTitle, content: newContent });
      const ns = await api.listMasterNotes(gameId);
      setNotes(ns);
      setNewTitle(''); setNewContent('');
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo crear la nota');
    }
  };

  const startEdit = (note) => {
    setEditingId(note.id);
    setEditTitle(note.title);
    setEditContent(note.content);
  };

  const saveEdit = async (noteId) => {
    setError('');
    try {
      await api.updateMasterNote(gameId, noteId, { title: editTitle, content: editContent });
      const ns = await api.listMasterNotes(gameId);
      setNotes(ns);
      setEditingId(null);
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo actualizar la nota');
    }
  };

  const deleteNote = async (noteId) => {
    if (!confirm('¿Eliminar esta nota privada?')) return;
    try {
      await api.deleteMasterNote(gameId, noteId);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      if (editingId === noteId) setEditingId(null);
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo eliminar');
    }
  };

  if (!isMaster) {
    return (
      <section className="master-notes">
        <h2>Notas del máster</h2>
        <p style={{ fontSize: '11px', color: '#94a3b8' }}>Solo el máster puede ver y editar notas privadas.</p>
      </section>
    );
  }

  return (
    <section className="master-notes">
      <h2>Notas privadas del máster</h2>
      {error && <p className="error">{error}</p>}
      {!editingId && (
        <form onSubmit={createNote} className="form" style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
          <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Título" />
          <textarea value={newContent} onChange={(e) => setNewContent(e.target.value)} placeholder="Contenido de la nota..." rows="3" style={{ fontSize: '12px' }} />
          <button type="submit">Agregar nota</button>
        </form>
      )}
      {editingId && (
        <div className="note-editor" style={{ marginBottom: 10 }}>
          <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} placeholder="Título" />
          <textarea value={editContent} onChange={(e) => setEditContent(e.target.value)} placeholder="Contenido..." rows="3" style={{ fontSize: '12px' }} />
          <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
            <button onClick={() => saveEdit(editingId)}>Guardar</button>
            <button type="button" onClick={() => setEditingId(null)}>Cancelar</button>
          </div>
        </div>
      )}
      <ul>
        {notes.map((n) => (
          <li key={n.id} className={`note-item ${editingId === n.id ? 'editing' : ''}`}>
            {editingId === n.id ? null : (
              <>
                <strong>{n.title}</strong>
                <p style={{ fontSize: '12px', color: '#cbd5e1', margin: '4px 0' }}>{n.content}</p>
                <span style={{ fontSize: '10px', color: '#94a3b8' }}>
                  {new Date(n.updated_at || n.created_at).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                </span>
                <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
                  <button onClick={() => startEdit(n)}>Editar</button>
                  <button onClick={() => deleteNote(n.id)} className="delete">×</button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
      {notes.length === 0 && !editingId && <p style={{ fontSize: '11px', color: '#94a3b8' }}>Sin notas privadas</p>}
    </section>
  );
}