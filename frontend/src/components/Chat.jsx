import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useRoomStore } from '../store/roomStore';

export default function Chat({ gameId }) {
  const [text, setText] = useState('');
  const { messages, addMessage, user } = useRoomStore();

  useEffect(() => {
    api.listMessages(gameId).then((msgs) => {
      useRoomStore.setState({ messages: msgs });
    });
  }, [gameId]);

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
        {messages.map((m) => (
          <div key={m.id} className={`msg ${m.type || 'chat'} ${m.authorId === user?.id ? 'mine' : ''}`}>
            <span className="author">{m.authorName || 'Anónimo'}</span>
            <span className="time">{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            <p>{m.content}</p>
            {m.roll && (
              <span className="roll-badge">{m.roll.notation} = {m.roll.total}</span>
            )}
          </div>
        ))}
      </div>
      <form onSubmit={handleSend} className="chat-form">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe un mensaje..." />
        <button type="submit">Enviar</button>
      </form>
    </section>
  );
}