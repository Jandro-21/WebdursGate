import { useState } from 'react';
import { useAuthStore } from '../store/authStore';

export default function Perfil() {
  const { user, updateProfile, loading, error } = useAuthStore();
  const [name, setName] = useState(user?.name || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || '');
  const [saved, setSaved] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaved(false);
    try {
      await updateProfile({ name, avatar_url: avatarUrl || null });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      // el store ya muestra el error
    }
  };

  return (
    <section className="perfil">
      <h2>Mi perfil</h2>
      {error && <p className="error">{error}</p>}
      {saved && <p className="ok">Guardado ✔</p>}
      <form onSubmit={handleSave} className="form" style={{ maxWidth: '400px' }}>
        <label>Nombre visible</label>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Tu nombre"
        />
        <label>URL del avatar (imagen pública o firmada de R2)</label>
        <input
          value={avatarUrl}
          onChange={(e) => setAvatarUrl(e.target.value)}
          placeholder="https://r2.dominio.com/avatar.png"
        />
        <p style={{ fontSize: '12px', color: '#94a3b8' }}>
          El avatar se muestra junto a tu nombre en el chat y el tablero.
        </p>
        <button type="submit" disabled={loading}>
          {loading ? 'Guardando...' : 'Guardar cambios'}
        </button>
      </form>

      {user?.avatar_url && (
        <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
          <img src={user.avatar_url} alt="Avatar" style={{ width: 48, height: 48, borderRadius: '50%', border: '2px solid #334155' }} />
          <span>Avatar actual</span>
        </div>
      )}
    </section>
  );
}