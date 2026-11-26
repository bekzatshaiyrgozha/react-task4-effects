import { createContext, useCallback, useContext, useMemo, useState } from "react";

// Authentication lives in a Context (not in Redux), as the task suggests.
// Demo auth: no server, the session is kept in localStorage. The password is never stored.
const SESSION_KEY = "mini-library-session";

const AuthContext = createContext(null);

function readSession() {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    return session?.username ? session : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSession);

  const login = useCallback(async (username, password) => {
    const name = username.trim();
    if (!/^[a-zA-Z0-9_.-]{3,20}$/.test(name)) {
      throw new Error("Username: 3–20 letters, numbers, dots, dashes or underscores");
    }
    if (password.length < 4) {
      throw new Error("Password must have at least 4 characters");
    }
    const session = { username: name.toLowerCase(), displayName: name, loggedInAt: Date.now() };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    setUser(session);
    return session;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, isAuthenticated: Boolean(user), login, logout }), [user, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
