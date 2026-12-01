import { createContext, useContext, useState, type ReactNode } from 'react';
import api from '../services/api';
import type { User } from '../types';

interface SignupData { firstName: string; lastName: string; email: string; password: string }
/** Decoded Google ID-token profile */
export interface GoogleProfile { email: string; name?: string; given_name?: string; family_name?: string; picture?: string; sub: string }

interface AuthContextValue {
  user: User | null;
  isSignedIn: boolean;
  isLoaded: boolean;
  login: (email: string, password: string) => Promise<User>;
  signup: (data: SignupData) => Promise<User>;
  googleLogin: (profile: GoogleProfile) => Promise<User>;
  updateUser: (updates: Partial<User> & Record<string, unknown>) => Promise<User>;
  logout: () => void;
}

const notMounted = (): never => { throw new Error('AuthProvider not mounted'); };
const AuthContext = createContext<AuthContextValue>({
  user: null,
  isSignedIn: false,
  isLoaded: false,
  login: notMounted,
  signup: notMounted,
  googleLogin: notMounted,
  updateUser: notMounted,
  logout: () => {},
});

interface AuthResponse { success: boolean; token: string; user: User; message?: string }

const readStoredUser = (): User | null => {
  try {
    const stored = localStorage.getItem('cineflow_user');
    return stored ? (JSON.parse(stored) as User) : null;
  } catch {
    return null;
  }
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(readStoredUser);

  const saveSession = (data: AuthResponse, fallback: string) => {
    if (!data.success) throw new Error(data.message || fallback);
    localStorage.setItem('cineflow_token', data.token);
    localStorage.setItem('cineflow_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const login = async (email: string, password: string) =>
    saveSession((await api.post<AuthResponse>('/users/login', { email, password })).data, 'Login failed');

  const signup = async ({ firstName, lastName, email, password }: SignupData) =>
    saveSession((await api.post<AuthResponse>('/users/register', { firstName, lastName, email, password })).data, 'Registration failed');

  const googleLogin = async (profile: GoogleProfile) =>
    saveSession((await api.post<AuthResponse>('/users/google', {
      email: profile.email,
      given_name: profile.given_name || profile.name,
      family_name: profile.family_name || '',
      picture: profile.picture,
      sub: profile.sub,
    })).data, 'Google Login failed');

  const updateUser = async (updates: Partial<User> & Record<string, unknown>) => {
    const { data } = await api.put<{ success: boolean; data: User; message?: string }>('/users/me', updates);
    if (!data.success) throw new Error(data.message || 'Failed to update profile');
    localStorage.setItem('cineflow_user', JSON.stringify(data.data));
    setUser(data.data);
    return data.data;
  };

  const logout = () => {
    localStorage.removeItem('cineflow_token');
    localStorage.removeItem('cineflow_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, isSignedIn: !!user, isLoaded: true, login, signup, googleLogin, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuthContext = () => useContext(AuthContext);
