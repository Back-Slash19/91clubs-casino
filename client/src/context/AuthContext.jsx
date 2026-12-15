import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { apiFetch, API_BASE } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [rechargePrompt, setRechargePrompt] = useState(null);

  useEffect(() => {
    const onRechargeRequired = (e) => {
      setRechargePrompt({
        message: e?.detail?.message || 'Please recharge first to bet on any game.'
      });
    };
    window.addEventListener('recharge-required', onRechargeRequired);
    return () => window.removeEventListener('recharge-required', onRechargeRequired);
  }, []);

  const addToast = useCallback((title, message, variant = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-4), { id, title, message, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('casino_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch('/api/auth/me');
      setUser(data.user);
    } catch {
      localStorage.removeItem('casino_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const token = localStorage.getItem('casino_token');
    if (!user || !token) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }

    const s = io(API_BASE || '/', { transports: ['websocket', 'polling'] });
    s.on('connect', () => {
      s.emit('authenticate', token);
    });

    s.on('wallet:update', ({ coins }) => {
      setUser((prev) => (prev ? { ...prev, coins } : prev));
    });

    s.on('user:notification', (notif) => {
      addToast(notif.title, notif.message, notif.type.includes('approved') ? 'success' : 'warning');
    });

    s.on('admin:notification', (notif) => {
      addToast(notif.title, notif.message, 'admin');
    });

    setSocket(s);
    return () => {
      s.disconnect();
    };
  }, [user?.id, user?.role, addToast]);

  const login = (token, userData) => {
    localStorage.setItem('casino_token', token);
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('casino_token');
    setUser(null);
    if (socket) socket.disconnect();
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, socket, login, logout, refreshUser, addToast }}>
      {children}
      {/* Global Recharge Required Popup */}
      {rechargePrompt && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[340px] bg-white rounded-2xl overflow-hidden shadow-2xl border border-rose-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-gradient-to-r from-[#ff6b6b] to-[#f95959] px-5 py-4 text-center text-white">
              <div className="w-12 h-12 mx-auto mb-2 rounded-full bg-white/20 flex items-center justify-center text-2xl font-black">
                ₹
              </div>
              <div className="text-base font-extrabold">Recharge Required</div>
            </div>
            <div className="p-5 text-center space-y-4">
              <p className="text-sm font-medium text-[#1e2637] leading-relaxed">
                {rechargePrompt.message}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => setRechargePrompt(null)}
                  className="py-2.5 rounded-full border border-slate-200 text-slate-600 font-bold text-sm hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setRechargePrompt(null);
                    window.dispatchEvent(new CustomEvent('open-recharge-wallet'));
                  }}
                  className="py-2.5 rounded-full bg-gradient-to-r from-[#ff6b6b] to-[#f95959] text-white font-bold text-sm shadow-md shadow-rose-500/25"
                >
                  Recharge Now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Global Live Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-xl p-4 shadow-2xl border backdrop-blur-md transition-all ${
              t.variant === 'admin'
                ? 'bg-amber-950/90 border-amber-500/50 text-amber-100'
                : t.variant === 'success'
                ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-100'
                : t.variant === 'warning'
                ? 'bg-rose-950/90 border-rose-500/50 text-rose-100'
                : 'bg-slate-900/95 border-slate-700 text-slate-100'
            }`}
          >
            <div className="font-semibold text-sm">{t.title}</div>
            <div className="text-xs opacity-90 mt-0.5">{t.message}</div>
          </div>
        ))}
      </div>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
