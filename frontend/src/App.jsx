import { useEffect, useState } from 'react';
import { useAuthStore } from './store/authStore';
import { api } from './services/api';
import Login from './components/Login';
import GameList from './components/GameList';
import GameCreate from './components/GameCreate';
import Perfil from './components/Perfil';
import Room from './components/Room';

export default function App() {
  const { isAuthenticated, loading, init, logout, user } = useAuthStore();
  const [view, setView] = useState(isAuthenticated ? 'lobby' : 'auth');
  const [roomGameId, setRoomGameId] = useState(null);

  // Inicializar sesión desde token guardado al montar
  useEffect(() => {
    init();
  }, [init]);

  // Cuando la sesión se resuelve, ajustar la vista
  useEffect(() => {
    if (!loading) {
      setView(isAuthenticated ? 'lobby' : 'auth');
    }
  }, [isAuthenticated, loading]);

  const handleLogin = () => {
    api.setAuthToken(getTokenFromStore());
    setView('lobby');
  };

  const handleLogout = () => {
    logout();
    setView('auth');
    setRoomGameId(null);
  };

  if (loading) {
    return (
      <div className="login" style={{ justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <div className="login-card" style={{ textAlign: 'center' }}>
          <h1>Cargando sesión...</h1>
        </div>
      </div>
    );
  }

  if (view === 'auth') return <Login onLogin={handleLogin} />;
  return (
    <div className="lobby">
      <header className="topbar">
        <h1>Mesa de rol</h1>
        <div className="topbar-actions">
          <span>Hola, {user?.name || 'jugador'}</span>
          <button onClick={handleLogout}>Cerrar sesión</button>
        </div>
      </header>
      <main>
        <GameCreate onCreated={(id) => { setRoomGameId(id); setView('room'); }} />
        <GameList onJoin={(id) => { setRoomGameId(id); setView('room'); }} />
        <Perfil />
      </main>
      {view === 'room' && roomGameId && (
        <Room gameId={roomGameId} onLeave={() => { setView('lobby'); setRoomGameId(null); }} />
      )}
    </div>
  );
}

function getTokenFromStore() {
  // El token se lee directamente de localStorage vía el servicio de auth
  return localStorage.getItem('mesa_de_rol_token');
}