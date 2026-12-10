import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { apiRequest, getToken, setToken } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [stalledCount, setStalledCount] = useState(0);

  const refreshStalledCount = useCallback(async () => {
    if (!getToken()) {
      setStalledCount(0);
      return;
    }
    try {
      const data = await apiRequest("/applications/stalled");
      setStalledCount(data.count || 0);
    } catch {
      // Ignore badge refresh errors
    }
  }, []);

  useEffect(() => {
    async function restoreSession() {
      const token = getToken();
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const data = await apiRequest("/auth/me");
        setUser(data.user);
        await refreshStalledCount();
      } catch {
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    restoreSession();

    const onUnauthorized = () => {
      setUser(null);
      setStalledCount(0);
    };
    window.addEventListener("hp:unauthorized", onUnauthorized);
    return () => window.removeEventListener("hp:unauthorized", onUnauthorized);
  }, [refreshStalledCount]);

  async function login(email, password) {
    const data = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setToken(data.token);
    setUser(data.user);
    await refreshStalledCount();
    return data.user;
  }

  function logout() {
    setToken(null);
    setUser(null);
    setStalledCount(0);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        isRecruiter: user?.role === "recruiter",
        isInterviewer: user?.role === "interviewer",
        stalledCount,
        refreshStalledCount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}