import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { authApi, AuthUser } from '../api/authApi';
import { apiClient, setActiveOrgId } from '@/lib/axios';

export interface LoginOutcome {
  mfaRequired?: boolean;
  mfaToken?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  setUser: (user: AuthUser | null) => void;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<LoginOutcome>;
  verify2Fa: (code: string, mfaToken?: string) => Promise<void>;
  register: (name: string, email: string, password: string, confirmPassword: string) => Promise<void>;
  acceptInvite: (token: string, password: string, confirmPassword: string, name?: string) => Promise<void>;
  logout: () => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const userData = await authApi.me();
      setUser(userData);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const userData = await authApi.me();
        setUser(userData);
      } catch {
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };
    checkAuth();
  }, []);

  const login = async (email: string, password: string): Promise<LoginOutcome> => {
    setActiveOrgId(null);
    const response = await authApi.login(email, password);
    if (response.mfaRequired) {
      return { mfaRequired: true, mfaToken: response.mfaToken };
    }
    if (response.orgId) {
      setActiveOrgId(response.orgId);
    }
    if (response.id && response.name && response.email && response.role) {
      setUser({
        id: response.id,
        name: response.name,
        email: response.email,
        role: response.role,
        orgId: response.orgId,
      });
    }
    return { mfaRequired: false };
  };

  const verify2Fa = async (code: string, mfaToken?: string): Promise<void> => {
    const response = await authApi.verify2Fa(code, mfaToken);
    if (response.orgId) {
      setActiveOrgId(response.orgId);
    }
    if (response.id && response.name && response.email && response.role) {
      setUser({
        id: response.id,
        name: response.name,
        email: response.email,
        role: response.role,
        orgId: response.orgId,
      });
    }
  };

  const register = async (name: string, email: string, password: string, confirmPassword: string) => {
    setActiveOrgId(null);
    const response = await authApi.register(name, email, password, confirmPassword);
    if (response.orgId) {
      setActiveOrgId(response.orgId);
    }
    if (response.id && response.name && response.email && response.role) {
      setUser({
        id: response.id,
        name: response.name,
        email: response.email,
        role: response.role,
        orgId: response.orgId,
      });
    }
  };

  const acceptInvite = async (token: string, password: string, confirmPassword: string, name?: string) => {
    setActiveOrgId(null);
    const response = await authApi.acceptInvite(token, password, confirmPassword, name);
    if (response.orgId) {
      setActiveOrgId(response.orgId);
    }
    if (response.id && response.name && response.email && response.role) {
      setUser({
        id: response.id,
        name: response.name,
        email: response.email,
        role: response.role,
        orgId: response.orgId,
      });
    }
  };

  const logout = async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // ignore
    }
    setActiveOrgId(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, setUser, refreshUser, login, verify2Fa, register, acceptInvite, logout, isLoading }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
