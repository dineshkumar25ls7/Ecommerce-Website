import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { api, getToken, setToken } from "../api";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [access, setAccess] = useState({ owner: false, ownerSignIn: false });
  const [checkingOwner, setCheckingOwner] = useState(true);
  useEffect(() => {
    api("/store-access")
      .then((d) => setAccess({ owner: d.owner === true, ownerSignIn: d.ownerSignIn === true }))
      .catch(() => setAccess({ owner: false, ownerSignIn: false }))
      .finally(() => setCheckingOwner(false));
  }, []);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken()); // true while restoring a saved session

  useEffect(() => {
    if (!getToken()) return;
    api("/me")
      .then((d) => setUser(d.user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  const authenticate = useCallback(async (path, body) => {
    const d = await api(path, { method: "POST", body });
    setToken(d.token);
    setUser(d.user);
    return d.user;
  }, []);

  const login = (email, password) =>
    authenticate("/login", { email, password });
  const register = (name, email, password) =>
    authenticate("/register", { name, email, password });
  const logout = () => {
    api("/logout", { method: "POST" }).catch(() => {});
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        checkingOwner,
        ownerSignIn: access.ownerSignIn,
        canAdmin: access.owner || user?.role === "admin",
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
