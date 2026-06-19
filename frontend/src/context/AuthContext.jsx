import React, { createContext, useContext, useState, useEffect } from 'react';
import API from '../api/axios';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const storedUser = localStorage.getItem('user');
      return storedUser ? JSON.parse(storedUser) : null;
    } catch (e) {
      return null;
    }
  });
  const [accessToken, setAccessToken] = useState(() => {
    return localStorage.getItem('accessToken') || null;
  });
  const [isLoading, setIsLoading] = useState(true);

  const isTokenExpired = (token) => {
    if (!token) return true;
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return true;
      // Use standard window.atob to decode the JWT payload
      const payload = JSON.parse(window.atob(parts[1]));
      const now = Math.floor(Date.now() / 1000);
      return payload.exp < now;
    } catch (e) {
      return true;
    }
  };

  // Restore or refresh session on app load
  useEffect(() => {
    const restoreSession = async () => {
      const storedUser = localStorage.getItem('user');
      const token = localStorage.getItem('accessToken');
      const storedRefreshToken = localStorage.getItem('refreshToken');

      if (storedUser && storedRefreshToken) {
        // If access token is still valid, use it directly
        if (token && !isTokenExpired(token)) {
          setAccessToken(token);
          setUser(JSON.parse(storedUser));
          setIsLoading(false);
          return;
        }

        // Access token is missing or expired, attempt to refresh it
        try {
          const res = await API.post('/api/auth/refresh', { refreshToken: storedRefreshToken });
          const newToken = res.data.accessToken;
          setAccessToken(newToken);
          localStorage.setItem('accessToken', newToken);
          setUser(JSON.parse(storedUser));
        } catch (err) {
          console.error('Session refresh failed:', err);
          // Only log out if it is an explicit 400/401 auth failure from the server
          if (err.response && [400, 401].includes(err.response.status)) {
            setUser(null);
            setAccessToken(null);
            localStorage.removeItem('accessToken');
            localStorage.removeItem('refreshToken');
            localStorage.removeItem('user');
          } else {
            // Keep the session intact for network issues or 5xx server errors
            setAccessToken(token);
            setUser(JSON.parse(storedUser));
          }
        }
      } else {
        // No session stored
        setUser(null);
        setAccessToken(null);
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
      }
      setIsLoading(false);
    };
    restoreSession();
  }, []);

  const login = async (email, password) => {
    setIsLoading(true);
    try {
      const res = await API.post('/api/auth/login', { email, password });
      const { user: userData, accessToken: token, refreshToken } = res.data;
      
      setUser(userData);
      setAccessToken(token);
      localStorage.setItem('accessToken', token);
      if (refreshToken) {
        localStorage.setItem('refreshToken', refreshToken);
      }
      localStorage.setItem('user', JSON.stringify(userData));
      return userData;
    } catch (err) {
      console.error('Login error:', err);
      throw err.response?.data?.message || 'Login failed. Please try again.';
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (email, username, password) => {
    setIsLoading(true);
    try {
      await API.post('/api/auth/register', { email, username, password });
    } catch (err) {
      console.error('Registration error:', err);
      throw err.response?.data?.message || 'Registration failed. Please try again.';
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await API.post('/api/auth/logout');
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      setUser(null);
      setAccessToken(null);
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, accessToken, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
