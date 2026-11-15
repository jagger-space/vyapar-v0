import { create } from "zustand";
import client from "../api/client.js";

const TOKEN_KEY = "pos_token";
const USER_KEY = "pos_user";

const readStoredUser = () => {
  try {
    const value = localStorage.getItem(USER_KEY);
    return value ? JSON.parse(value) : null;
  } catch {
    localStorage.removeItem(USER_KEY);
    return null;
  }
};

const clearSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

const persistSession = (token, user) => {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};

export const useAuthStore = create((set, get) => ({
  user: readStoredUser(),
  token: localStorage.getItem(TOKEN_KEY),
  isHydrating: false,
  hasHydrated: false,

  setSession: (token, user) => {
    persistSession(token, user);
    set({ user, token, hasHydrated: true, isHydrating: false });
  },

  login: async (username, password) => {
    const response = await client.post("/auth/login", { username, password });
    const { token, user } = response.data;

    get().setSession(token, user);

    return user;
  },

  signup: async (fullName, username, password) => {
    const response = await client.post("/auth/signup", {
      full_name: fullName,
      username,
      password,
    });
    return response.data;
  },

  logout: () => {
    clearSession();
    set({ user: null, token: null, hasHydrated: true, isHydrating: false });
  },

  hydrate: async () => {
    if (get().isHydrating || get().hasHydrated) {
      return;
    }

    const token = localStorage.getItem(TOKEN_KEY);

    if (!token) {
      set({ user: null, token: null, hasHydrated: true });
      return;
    }

    set({ token, isHydrating: true });

    try {
      const response = await client.get("/auth/me");
      const user = response.data.user;
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      set({ user, token, isHydrating: false, hasHydrated: true });
    } catch {
      clearSession();
      set({ user: null, token: null, isHydrating: false, hasHydrated: true });
    }
  },
}));
