// src/context/AuthProvider.jsx
import React, { useEffect, useState } from 'react';
import {
  loginApi,
  registerApi,
  meApi,
  logoutApi,
  forgotPasswordApi,
  updateProfileApi,
} from '../api/auth';
import http from '../api/http';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from './AuthContext';

// Export as default to comply with react-refresh rule
export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);  // { name, role, email, id } or null
  const [loading, setLoading] = useState(true); // initial loading while checking session
  const [authLoading, setAuthLoading] = useState(false); // for login/register calls
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  const navigate = useNavigate();

  function showToast(type, message) {
    setToast({ type, message, id: Date.now() });
  }

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const interceptor = http.interceptors.response.use(
      (response) => response,
      (err) => {
        const url = err?.config?.url || "";
        const isAuthAttempt = /\/auth\/(login|register|me|forgot-password|reset-password)/.test(url);
        if (err?.response?.status === 401 && !isAuthAttempt) {
          setUser(null);
          localStorage.removeItem("token");
          delete http.defaults.headers.common.Authorization;
          navigate("/login", { replace: true });
        }
        return Promise.reject(err);
      }
    );
    return () => http.interceptors.response.eject(interceptor);
  }, [navigate]);

  useEffect(() => {
    // Try to restore session
    async function init() {
      setLoading(true);
      setError(null);
      try {
        // First, try GET /auth/me (works if backend sets HttpOnly cookie)
        const data = await meApi();
        // backend should return { user }
        if (data?.user) {
          setUser(data.user);
        } else if (data?.token) {
          // If backend returns token (no user field), save token in localStorage (fallback)
          localStorage.setItem('token', data.token);
          http.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
          setUser(null);
        } else {
          setUser(null);
        }
      } catch {
        // no active session
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  async function login(payload) {
    setAuthLoading(true);
    setError(null);
    try {
      const data = await loginApi(payload);
      // if backend sets HttpOnly cookie, meApi would show user on next reload.
      if (data?.user) {
        setUser(data.user);
      }
      if (data?.token) {
        // fallback: save token in localStorage and set auth header
        localStorage.setItem('token', data.token);
        http.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
        if (data.user) setUser(data.user);
      }
      setAuthLoading(false);
      const roleLabel = data?.user?.role === "official" ? "Official" : "Citizen";
      showToast("success", `Signed in as ${roleLabel}`);
      return { ok: true, user: data?.user || null };
    } catch (err) {
      setAuthLoading(false);
      const message = err?.response?.data?.message || err.message || 'Login failed';
      setError(message);
      showToast("error", message);
      return { ok: false, message };
    }
  }

  async function register(payload) {
    setAuthLoading(true);
    setError(null);
    try {
      const data = await registerApi(payload);
      if (data?.user) setUser(data.user);
      if (data?.token) {
        localStorage.setItem('token', data.token);
        http.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
      }
      setAuthLoading(false);
      const roleLabel = data?.user?.role === "official" ? "Official" : "Citizen";
      showToast("success", `Account created as ${roleLabel}`);
      return { ok: true, user: data?.user || null };
    } catch (err) {
      setAuthLoading(false);
      const message = err?.response?.data?.message || err.message || 'Registration failed';
      setError(message);
      showToast("error", message);
      return { ok: false, message };
    }
  }

  async function logout() {
    try {
      await logoutApi(); // backend should clear cookie if used
    } catch { /* ignore */ }
    // cleanup frontend state
    setUser(null);
    localStorage.removeItem('token');
    delete http.defaults.headers.common['Authorization'];
    navigate('/login');
  }

  async function forgotPassword(email) {
    setAuthLoading(true);
    setError(null);
    try {
      const data = await forgotPasswordApi({ email });
      setAuthLoading(false);
      return { ok: true, data };
    } catch (err) {
      setAuthLoading(false);
      const message = err?.response?.data?.message || err.message || 'Failed to start password reset';
      setError(message);
      return { ok: false, message };
    }
  }

  async function updateProfile(profileData) {
    setAuthLoading(true);
    setError(null);
    try {
      const data = await updateProfileApi(profileData);
      if (data?.user) {
        setUser(data.user);
      }
      setAuthLoading(false);
      return { ok: true };
    } catch (err) {
      setAuthLoading(false);
      const message = err?.response?.data?.message || 'Profile update failed';
      setError(message);
      return { ok: false, message };
    }
  }

  async function resetPassword(payload) {
    setAuthLoading(true);
    setError(null);
    try {
      const data = await http.post('/auth/reset-password', {
        token: payload?.token,
        password: payload?.password,
        confirmPassword: payload?.confirmPassword,
      });
      setAuthLoading(false);
      return { ok: true, data: data.data };
    } catch (err) {
      setAuthLoading(false);
      const message = err?.response?.data?.message || 'Password reset failed';
      setError(message);
      return { ok: false, message };
    }
  }

  async function changePassword(payload) {
    setAuthLoading(true);
    setError(null);
    try {
      const data = await http.put('/auth/change-password', payload);
      setAuthLoading(false);
      return { ok: true, message: data.data?.message || 'Password updated successfully' };
    } catch (err) {
      setAuthLoading(false);
      const message = err?.response?.data?.message || 'Password change failed';
      setError(message);
      return { ok: false, message };
    }
  }

  async function deleteAccount() {
    setAuthLoading(true);
    setError(null);
    try {
      await http.delete('/auth/account');
      setUser(null);
      localStorage.removeItem('token');
      delete http.defaults.headers.common['Authorization'];
      setAuthLoading(false);
      navigate('/login');
      return { ok: true };
    } catch (err) {
      setAuthLoading(false);
      const message = err?.response?.data?.message || 'Account deletion failed';
      setError(message);
      return { ok: false, message };
    }
  }

  const value = {
    user,
    setUser,
    loading,      // boolean while checking session
    authLoading,  // boolean while login/register calls
    error,
    toast,
    showToast,
    clearToast: () => setToast(null),
    login,
    logout,
    register,
    updateProfile,
    forgotPassword,
    resetPassword,
    changePassword,
    deleteAccount,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export { AuthProvider };
