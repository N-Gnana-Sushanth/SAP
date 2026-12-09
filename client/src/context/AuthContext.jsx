import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiUrl } from '../config/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Per-tab isolated session storage: ensures each browser tab maintains independent authentication
  const [token, setToken] = useState(() => {
    try {
      // Clean up any legacy shared localStorage token to ensure cross-tab isolation
      localStorage.removeItem('college_mentoring_token');
      return sessionStorage.getItem('college_mentoring_token');
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState(true);

  // Load current user profile from existing token
  useEffect(() => {
    async function loadUser() {
      if (!token) {
        setIsLoading(false);
        return;
      }
      try {
        const res = await fetch(apiUrl('/api/auth/me'), {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        } else {
          // Token expired or invalid
          sessionStorage.removeItem('college_mentoring_token');
          localStorage.removeItem('college_mentoring_token');
          setToken(null);
          setUser(null);
        }
      } catch (err) {
        console.error('Failed to authenticate token:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadUser();
  }, [token]);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl('/api/auth/me'), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      }
    } catch (err) {
      console.error('Failed to refresh user:', err);
    }
  }, [token]);

  const login = async (email, password) => {
    const res = await fetch(apiUrl('/api/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Login failed');
    }
    // Store in tab-isolated sessionStorage
    sessionStorage.setItem('college_mentoring_token', data.token);
    localStorage.removeItem('college_mentoring_token');
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const demoLogin = async (email) => {
    const res = await fetch(apiUrl('/api/auth/demo-login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Demo login failed');
    }
    // Store in tab-isolated sessionStorage
    sessionStorage.setItem('college_mentoring_token', data.token);
    localStorage.removeItem('college_mentoring_token');
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const registerStudent = async (formData) => {
    const res = await fetch(apiUrl('/api/auth/register/student'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Registration failed');
    }
    sessionStorage.setItem('college_mentoring_token', data.token);
    localStorage.removeItem('college_mentoring_token');
    setToken(data.token);
    setUser(data.user);
    return data;
  };

  const registerMentor = async (formData) => {
    const res = await fetch(apiUrl('/api/auth/register/mentor'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Registration failed');
    }
    sessionStorage.setItem('college_mentoring_token', data.token);
    localStorage.removeItem('college_mentoring_token');
    setToken(data.token);
    setUser(data.user);
    return data;
  };

  const registerFaculty = async (formData) => {
    const res = await fetch(apiUrl('/api/auth/register/faculty'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Registration failed');
    }
    sessionStorage.setItem('college_mentoring_token', data.token);
    localStorage.removeItem('college_mentoring_token');
    setToken(data.token);
    setUser(data.user);
    return data;
  };

  const logout = () => {
    // Clear only this tab's sessionStorage — other tabs remain logged in independently
    sessionStorage.removeItem('college_mentoring_token');
    sessionStorage.removeItem('college_mentoring_refresh_token');
    sessionStorage.removeItem('college_mentoring_id_token');
    sessionStorage.removeItem('college_mentoring_auth_provider');
    localStorage.removeItem('college_mentoring_token');
    localStorage.removeItem('college_mentoring_refresh_token');
    localStorage.removeItem('college_mentoring_id_token');
    localStorage.removeItem('college_mentoring_auth_provider');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        login,
        demoLogin,
        registerStudent,
        registerMentor,
        registerFaculty,
        logout,
        refreshUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
