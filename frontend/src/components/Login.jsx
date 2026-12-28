import { useState } from 'react';
import { useAuthStore } from '../store/authStore';

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [loading, setLoading] = useState(false);
  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const storeLoading = useAuthStore((s) => s.loading);
  const error = useAuthStore((s) => s.error);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(false);
    try {
      if (mode === 'login') {
        await login({ email, password });
      } else {
        await register({ email, password, name });
      }
      onLogin();
    } catch {
      // El store ya guarda el error; se muestra abajo
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    useAuthStore.getState().logout();
  };

  return (
    <div className="login">
      <div className="login-card">
        <h1>{mode === 'login' ? 'Iniciar sesión' : 'Registrarse'}</h1>
        <form onSubmit={handleSubmit} className="login-form">
          {mode === 'register' && (
            <>
              <label>Nombre visible</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tu nombre"
              />
            </>
          )}
          <label>Email</label>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo@ejemplo.com" />
          <label>Contraseña</label>
          <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          {error && <p className="error">{error}</p>}
          <button type="submit" disabled={loading || storeLoading}>
            {loading || storeLoading ? 'Procesando...' : mode === 'login' ? 'Entrar' : 'Crear cuenta'}
          </button>
        </form>
        <p className="switch">
          {mode === 'login'
            ? '¿No tienes cuenta? <button type="button" onClick={() => setMode("register")}>Regístrate</button>'
            : '¿Ya tienes cuenta? <button type="button" onClick={() => setMode("login")}>Inicia sesión</button>'}
        </p>
        <button type="button" onClick={handleLogout} className="logout">
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}