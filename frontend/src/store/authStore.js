import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { setToken, removeToken, getToken, isTokenExpired, decodePayload } from '../services/auth';
import { api, setAuthToken, clearAuthToken } from '../services/api';

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,        // { id, email, name, role, avatar_url? }
      token: null,       // JWT
      isAuthenticated: false,
      loading: false,
      error: null,

      // Inicializar sesión desde token guardado (sesión persistente tras recarga)
      init: async () => {
        const token = getToken();
        if (!token || isTokenExpired(token)) {
          set({ user: null, token: null, isAuthenticated: false, loading: false });
          return;
        }
        set({ token, loading: true });
        try {
          setAuthToken(token);
          const payload = decodePayload(token);
          // Intentar obtener datos frescos del servidor
          try {
            const me = await api.me();
            set({ user: me, token, isAuthenticated: true, loading: false, error: null });
          } catch {
            // Si /auth/me falla, confiamos en el payload del JWT
            set({
              user: {
                id: payload.sub,
                email: payload.email,
                name: payload.name,
                role: payload.role,
              },
              token,
              isAuthenticated: true,
              loading: false,
              error: null,
            });
          }
        } catch {
          set({ user: null, token: null, isAuthenticated: false, loading: false });
          removeToken();
          clearAuthToken();
        }
      },

      login: async ({ email, password, name }) => {
        set({ loading: true, error: null });
        try {
          const res = await api.login({ email, password });
          // Registrar nombre visible si vino (registro) — el backend lo guarda
          const user = {
            id: res.user.id,
            email: res.user.email,
            name: res.user.name,
            role: res.user.role,
          };
          setToken(res.token);
          setAuthToken(res.token);
          set({ user, token: res.token, isAuthenticated: true, loading: false, error: null });
          return user;
        } catch (err) {
          const msg = err.data?.error || err.message || 'Error al iniciar sesión';
          set({ error: msg, loading: false });
          throw err;
        }
      },

      register: async ({ email, password, name }) => {
        set({ loading: true, error: null });
        try {
          await api.register({ email, password, name });
          // Luego autenticamos
          return get().login({ email, password, name });
        } catch (err) {
          const msg = err.data?.error || err.message || 'Error al registrarse';
          set({ error: msg, loading: false });
          throw err;
        }
      },

      logout: () => {
        removeToken();
        clearAuthToken();
        set({ user: null, token: null, isAuthenticated: false, loading: false, error: null });
      },

      updateProfile: async (patch) => {
        set({ loading: true, error: null });
        try {
          const updated = await api.patch('/auth/me', patch);
          const user = { ...get().user, ...updated };
          set({ user, loading: false, error: null });
          return user;
        } catch (err) {
          const msg = err.data?.error || err.message || 'Error al actualizar perfil';
          set({ error: msg, loading: false });
          throw err;
        }
      },
    }),
    {
      name: 'mesa-de-rol-auth', // clave de localStorage
      partialize: (state) => ({ token: state.token, user: state.user }),
    }
  )
);