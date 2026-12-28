import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useRoomStore } from '../store/roomStore';
import { roll } from '../utils/dice';
import { subscribe, send } from '../services/ws';

export default function CharSheet({ gameId }) {
  const [sheets, setSheets] = useState([]);
  const [editing, setEditing] = useState(null); // sheet id o 'new'
  const [attrs, setAttrs] = useState({});
  const [error, setError] = useState('');
  const { user, tokens, addRoll, addMessage } = useRoomStore();
  const isMaster = user?.role === 'master';

  useEffect(() => {
    api.listSheets(gameId).then(setSheets).catch(() => setError('No se pudieron cargar las fichas'));
  }, [gameId]);

  // Recibir tiradas en tiempo real vía WebSocket
  useEffect(() => {
    const unsub = subscribe('roll', (msg) => {
      addRoll(msg.roll);
      addMessage(msg.message);
    });
    return unsub;
  }, []);

  const canEdit = (sheet) =>
    sheet.ownerId === user?.id || user?.role === 'master';

  const linkedTokens = (sheet) =>
    tokens.filter((t) => t.sheetId === sheet.id);

  const startEdit = (sheet) => {
    setEditing(sheet ? sheet.id : 'new');
    setAttrs(sheet ? { ...sheet.attributes } : {});
  };

  const saveSheet = async () => {
    try {
      if (editing === 'new') {
        const s = await api.createSheet(gameId, { name: attrs.name || 'Personaje', attributes: attrs });
        setSheets((prev) => [...prev, s]);
      } else {
        const s = await api.updateSheet(gameId, editing, { attributes: attrs });
        setSheets((prev) => prev.map((sh) => (sh.id === editing ? { ...sh, ...s } : sh)));
        // Si la ficha tiene vida, actualizar los tokens vinculados
        if (attrs.hp !== undefined) {
          const linked = linkedTokens({ ...sheets.find((sh) => sh.id === editing), attributes: attrs });
          for (const t of linked) {
            send({ type: 'token:update', tokenId: t.id, hp: attrs.hp, maxHp: attrs.max_hp || attrs.maxHp });
          }
        }
      }
      setEditing(null);
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo guardar la ficha');
    }
  };

  const rollAttr = async (key, value) => {
    const notation = String(value);
    try {
      const r = roll(notation); // validación local
      // El servidor es la fuente de verdad: tira y guarda con characterSheetId
      const data = await api.rollDice(gameId, { notation, characterSheetId: null });
      // addRoll se hace vía WebSocket cuando el servidor difunde
    } catch (e) {
      setError('Notación inválida para tirar');
    }
  };

  const handleLink = async (sheetId, tokenId) => {
    try {
      await api.linkSheetToToken(gameId, sheetId, tokenId);
      setSheets((prev) => prev.map((s) => (s.id === sheetId ? { ...s, linked: true } : s)));
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo enlazar la ficha');
    }
  };

  return (
    <section className="char-sheet">
      <h2>Fichas de personaje</h2>
      {error && <p className="error">{error}</p>}
      <button onClick={() => startEdit(null)}>+ Nueva ficha</button>
      <ul>
        {sheets.map((s) => {
          const linked = linkedTokens(s);
          return (
            <li key={s.id} className="sheet-item">
              <div className="sheet-info">
                <strong>{s.name}</strong>
                <span className={`role ${s.ownerId === user?.id ? 'dueño' : 'lectura'}`}>
                  {s.ownerId === user?.id ? 'Tú (dueño)' : s.ownerId ? 'Ajeno (solo lectura)' : '—'}
                </span>
                {linked.length > 0 && (
                  <span style={{ fontSize: '11px', color: '#60a5fa', marginLeft: 'auto' }}>
                    🔗 {linked.length} token{linked.length > 1 ? 's' : ''} vinculado{linked.length > 1 ? 's' : ''}
                  </span>
                )}
              </div>
              <div className="attrs">
                {Object.entries(s.attributes || {}).map(([k, v]) => (
                  <div key={k} className="attr">
                    <span>{k}:</span>
                    <span
                      onClick={() => rollAttr(k, v)}
                      style={{ cursor: 'pointer', color: '#60a5fa' }}
                    >
                      {v}
                    </span>
                  </div>
                ))}
              </div>
              <div className="sheet-actions">
                {linked.length > 0 && (
                  <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                    Tokens: {linked.map((t) => t.name).join(', ')}
                  </div>
                )}
                {!linked.length && isMaster && (
                  <button
                    onClick={() => {
                      const t = tokens.find((tk) => !tk.sheetId);
                      if (t) handleLink(s.id, t.id);
                    }}
                    className="link"
                  >
                    Enlazar a token sin ficha
                  </button>
                )}
                {canEdit(s) && (
                  <button onClick={() => startEdit(s)}>Editar</button>
                )}
                {!canEdit(s) && (
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>Solo lectura</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {editing !== null && (
        <div className="sheet-editor">
          <h3>{editing === 'new' ? 'Nueva ficha' : 'Editar ficha'}</h3>
          <label>Nombre</label>
          <input
            value={attrs.name || ''}
            onChange={(e) => setAttrs({ ...attrs, name: e.target.value })}
          />
          <p>Añade atributos clave/valor (ej. Fuerza: 1d8+2, Vida: 20):</p>
          <div className="attr-editor">
            {Object.entries(attrs).filter(([k]) => k !== 'name').map(([k, v]) => (
              <div key={k} className="attr-row">
                <input
                  value={k}
                  onChange={(e) => {
                    const n = { ...attrs }; delete n[k]; n[e.target.value] = v; setAttrs(n);
                  }}
                  placeholder="Clave"
                />
                <input
                  value={v}
                  onChange={(e) => setAttrs({ ...attrs, [k]: e.target.value })}
                  placeholder="Valor/dado"
                />
              </div>
            ))}
            <button type="button" onClick={() => setAttrs({ ...attrs, ['attr_' + Date.now()]: '' })}>
              + Atributo
            </button>
          </div>
          <button onClick={saveSheet}>{editing === 'new' ? 'Crear' : 'Guardar'}</button>
          <button type="button" onClick={() => setEditing(null)}>Cancelar</button>
        </div>
      )}
    </section>
  );
}