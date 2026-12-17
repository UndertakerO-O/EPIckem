export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "")
  ?? (import.meta.env.DEV ? "http://localhost:3000" : "");

export const AUTH_API_BASE_URL = API_BASE_URL ? `${API_BASE_URL}/api/auth` : "";
