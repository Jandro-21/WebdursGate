import { useState } from 'react';
import { api } from '../services/api';
import { useRoomStore } from '../store/roomStore';

export default function MembersList({ gameId }) {
  const { members, setMembers, user } = useRoomStore();
  const [kicking, setKicking] = useState(null); // memberId
  const [transferring, setTransferring] = useState(null); // memberId
  const [error, setError] = useState('');

  const handleKick = async (memberId) => {
    setError('');
    setKicking(memberId);
    try {
      await api.kickMember(gameId, memberId);
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo expulsar');
    } finally {
      setKicking(null);
    }
  };

  const handleTransfer = async (memberId) => {
    setError('');
    setTransferring(memberId);
    try {
      await api.transferMaster(gameId, memberId);
      setMembers((prev) =>
        prev.map((m) =>
          m.id === memberId ? { ...m, role: 'master' } : { ...m, role: 'jugador' }
        )
      );
    } catch (err) {
      setError(err.data?.error || err.message || 'No se pudo transferir el máster');
    } finally {
      setTransferring(null);
    }
  };

  const masterId = (members.find((m) => m.role === 'master') || {}).id;

  return (
    <section className="members-list">
      <h2>Miembros ({members.length})</h2>
      {error && <p className="error">{error}</p>}
      <ul>
        {members.map((m) => {
          const isMe = m.userId === user?.id;
          const isMasterRole = m.role === 'master';
          return (
            <li key={m.id} className="member-item">
              <div className="member-info">
                <span className={`role ${isMasterRole ? 'master' : 'jugador'}`}>
                  {isMasterRole ? 'Máster' : 'Jugador'}
                </span>
                <strong>{m.name}</strong>{isMe ? ' (tú)' : ''}
                <span style={{ marginLeft: 'auto', fontSize: '11px', color: '#94a3b8' }}>
                  {m.online ? '● conectado' : '○ desconectado'}
                </span>
              </div>
              <div className="member-actions">
                {isMasterRole && masterId !== m.id && (
                  <>
                    <button
                      onClick={() => handleTransfer(m.id)}
                      disabled={transferring === m.id}
                      className="transfer"
                    >
                      {transferring === m.id ? 'Transfiriendo...' : 'Hacer máster'}
                    </button>
                    <button
                      onClick={() => handleKick(m.id)}
                      disabled={kicking === m.id}
                      className="kick"
                    >
                      {kicking === m.id ? 'Expulsando...' : 'Expulsar'}
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}