import { create } from 'zustand';

export const useRoomStore = create((set) => ({
  gameId: null,
  user: null,
  game: null,        // { id, name, system, masterId, ... }
  members: [],       // [{ id, name, role, online }]
  sceneId: null,
  scene: null,       // { id, name, mapUrl, gridSize, showGrid, snap }
  tokens: [],        // [{ id, name, x, y, imageUrl, hp, maxHp, mp, maxMp, ownerId, masterOnly, sheetId }]
  sheets: [],        // fichas de personaje
  rolls: [],         // tiradas del chat
  messages: [],      // chat
  connected: false,
  error: null,
  selectedTokenId: null,

  setGameId: (gameId) => set({ gameId }),
  setUser: (user) => set({ user }),
  setGame: (game) => set({ game }),
  setMembers: (members) => set({ members }),
  setScene: (scene) => set({ scene, sceneId: scene.id }),
  setTokens: (tokens) => set({ tokens }),
  setSheets: (sheets) => set({ sheets }),
  setRolls: (rolls) => set({ rolls }),
  setMessages: (messages) => set({ messages }),
  setSelectedTokenId: (id) => set({ selectedTokenId: id }),

  // Actualización de un token (movimiento, barras, estados, etc.) desde el servidor
  updateToken: (tokenId, patch) =>
    set((state) => ({
      tokens: state.tokens.map((t) => (t.id === tokenId ? { ...t, ...patch } : t)),
    })),

  // Añadir un roll al chat (servidor es la fuente de verdad)
  addRoll: (roll) => set((state) => ({ rolls: [...state.rolls, roll] })),

  addMessage: (message) => set((state) => ({ messages: [...state.messages, message] })),

  setConnected: (connected) => set({ connected }),
  setError: (error) => set({ error }),
}));