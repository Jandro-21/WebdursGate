import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useRoomStore } from '../store/roomStore';
import { subscribe } from '../services/ws';

export default function Chat({ gameId }) {
  const [text, setText] = useState('');
  const { messages, addMessage, user } = useRoomStore();
  const isMaster = user?.role === 'master';

  // Cargar historial por REST al entrar
  useEffect(() => {
    api.listMessages(gameId).then((msgs) => {
      // Filtrar tiradas ocultas que no son del usuario y el usuario no es máster
      const visible = msgs.filter((m) => {
        if (m.type === 'roll' && m.hidden && !isMaster && m.authorId !== user?.id) {
          return false;
        }
        return true;
      });
      useRoomStore.setState({ messages: visible });
    });
  }, [gameId, user?.id, isMaster]);

  // Recibir mensajes en tiempo real vía WebSocket
  useEffect(() => {
    const unsub = subscribe('chat', (msg) => {
      addMessage(msg.message);
    });
    const unsubRoll = subscribe('roll', (msg) => {
      // Filtrar tiradas ocultas no propias
      if (msg.hidden && !isMaster && msg.message.authorId !== user?.id) {
        return;
      }
      addMessage(msg.message);
    });
    return () => { unsub(); unsubRoll(); };
  }, [user?.id, isMaster]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      const msg = await api.sendMessage(gameId, { content: text, type: 'chat' });
      addMessage(msg);
      setText('');
    } catch (err) {
      // ignore
    }
  };

  return (
    <section className="chat">
      <h2>Chat y tiradas</h2>
      <div className="chat-messages">
        {messages.map((m) => {
          const isOwn = m.authorId === user?.id;
          const isHiddenRoll = m.type === 'roll' && m.hidden && !isMaster && !isOwn;
          return (
            <div
              key={m.id}
              className={`msg ${m.type || 'chat'} ${isOwn ? 'mine' : ''} ${isHiddenRoll ? 'hidden' : ''}`}
            >
              {isHiddenRoll ? (
                <div className="hidden-msg">
                  <span className="author">[Tirada oculta del máster]</span>
                  <span className="time">
                    {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ) : (
                <>
                  <span className="author">{m.authorName || 'Anónimo'}</span>
                  <span className="time">
                    {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <p>{m.content}</p>
                  {m.roll && (
                    <span className="roll-badge">{m.roll.notation} = {m.roll.total}</span>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
      <form onSubmit={handleSend} className="chat-form">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Escribe un mensaje..."
        />
        <button type="submit">Enviar</button>
      </form>
    </section>
  );
}