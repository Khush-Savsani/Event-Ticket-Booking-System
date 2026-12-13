import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { authService, setOnUnauthorizedHandler, usersService } from '../services';
import { type LoginPayload, type UserProfile, UserRole } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (payload: LoginPayload) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  clearAuth: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearAuth = useCallback(() => {
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const profile = await usersService.getMe();
      setUser(profile.isEmailVerified ? profile : null);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    setOnUnauthorizedHandler(clearAuth);
    return () => setOnUnauthorizedHandler(null);
  }, [clearAuth]);

  useEffect(() => {
    let isMounted = true;

    async function hydrateSession() {
      try {
        const profile = await usersService.getMe();
        if (isMounted) {
          setUser(profile.isEmailVerified ? profile : null);
        }
      } catch {
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void hydrateSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload): Promise<UserProfile> => {
    await authService.login(payload);
    const profile = await usersService.getMe();
    if (!profile.isEmailVerified) {
      setUser(null);
      throw new Error('Please verify your email before accessing the application.');
    }
    setUser(profile);
    return profile;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const isAuthenticated = Boolean(user && user.isEmailVerified);
  const isAdmin = Boolean(user && user.isEmailVerified && user.role === UserRole.ADMIN);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated,
        isAdmin,
        login,
        logout,
        refreshUser,
        clearAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext must be used inside AuthProvider');
  }

  return context;
}
