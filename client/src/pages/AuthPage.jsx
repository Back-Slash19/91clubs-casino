import React, { useState } from 'react';
import { ChevronLeft, Smartphone, Mail, Lock, Eye, EyeOff, Headset, ShieldCheck, User } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const { login } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [loginTab, setLoginTab] = useState('phone'); // 'phone' | 'email'
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [agree, setAgree] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const identifier = loginTab === 'phone' ? phone.trim() : email.trim();
        const data = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ identifier, password })
        });
        login(data.token, data.user);
      } else {
        if (password !== confirmPassword) {
          setSubmitting(false);
          return setError('Passwords do not match');
        }
        if (!agree) {
          setSubmitting(false);
          return setError('Please agree to the Privacy Agreement');
        }
        const data = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            phone: phone.trim(),
            password,
            inviteCode: inviteCode.trim()
          })
        });
        login(data.token, data.user);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (id, pass, tab = 'phone') => {
    setMode('login');
    setLoginTab(tab);
    if (tab === 'phone') setPhone(id);
    else setEmail(id);
    setPassword(pass);
  };

  return (
    <div className="app-shell flex flex-col bg-[#f7f8ff]">
      {/* Coral-Red Gradient Header */}
      <div className="coral-gradient-v text-white px-4 pt-3 pb-7">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMode(mode === 'register' ? 'login' : 'login')}
            className="p-1.5 rounded-full hover:bg-white/10"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <img
            src="https://91appte.com/logo.png"
            alt="91CLUB"
            className="h-8 object-contain brightness-0 invert"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
          <div className="flex items-center gap-1.5 bg-white/20 px-2.5 py-1 rounded-full text-xs font-semibold">
            <span>🇺🇸</span>
            <span>EN</span>
          </div>
        </div>

        <div className="mt-5">
          <h1 className="text-xl font-bold">{mode === 'login' ? 'Log in' : 'Register'}</h1>
          <p className="text-xs text-white/90 mt-1 leading-relaxed">
            {mode === 'login'
              ? 'Please log in with your phone number or email. If you forget your password, please contact customer service.'
              : 'Please register by phone number or email'}
          </p>
        </div>
      </div>

      {/* Form Area */}
      <div className="flex-1 px-5 pt-4 pb-8 -mt-3 bg-[#f7f8ff] rounded-t-2xl">
        {/* Tabs */}
        {mode === 'login' ? (
          <div className="grid grid-cols-2 border-b border-slate-200 mb-6">
            <button
              type="button"
              onClick={() => { setLoginTab('phone'); setError(''); }}
              className={`py-3 flex flex-col items-center gap-1 text-sm font-semibold border-b-2 transition ${
                loginTab === 'phone' ? 'border-[#f95959] text-[#f95959]' : 'border-transparent text-[#768096]'
              }`}
            >
              <Smartphone className="w-5 h-5" />
              <span>phone number</span>
            </button>
            <button
              type="button"
              onClick={() => { setLoginTab('email'); setError(''); }}
              className={`py-3 flex flex-col items-center gap-1 text-sm font-semibold border-b-2 transition ${
                loginTab === 'email' ? 'border-[#f95959] text-[#f95959]' : 'border-transparent text-[#768096]'
              }`}
            >
              <Mail className="w-5 h-5" />
              <span>Email Login</span>
            </button>
          </div>
        ) : (
          <div className="border-b-2 border-[#f95959] pb-3 mb-6 flex flex-col items-center text-[#f95959] font-semibold text-sm">
            <Smartphone className="w-5 h-5 mb-1" />
            <span>Register your phone</span>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'login' && loginTab === 'email' ? (
            <div>
              <label className="flex items-center gap-2 text-sm font-semibold text-[#1e2637] mb-2">
                <Mail className="w-4 h-4 text-[#f95959]" /> Email / Username
              </label>
              <input
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Please enter your email or username"
                className="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm text-[#1e2637] focus:outline-none focus:border-[#f95959]"
              />
            </div>
          ) : (
            <div>
              <label className="flex items-center gap-2 text-sm font-semibold text-[#1e2637] mb-2">
                <Smartphone className="w-4 h-4 text-[#f95959]" /> Phone number
              </label>
              <div className="flex gap-2">
                <select
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="px-3 py-3 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-[#1e2637] focus:outline-none"
                >
                  <option value="+91">+91</option>
                  <option value="+1">+1</option>
                  <option value="+44">+44</option>
                </select>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Please enter the phone number"
                  className="flex-1 px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm text-[#1e2637] focus:outline-none focus:border-[#f95959]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-[#1e2637] mb-2">
              <Lock className="w-4 h-4 text-[#f95959]" /> Password
            </label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm text-[#1e2637] focus:outline-none focus:border-[#f95959] pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#768096]"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <>
              <div>
                <label className="flex items-center gap-2 text-sm font-semibold text-[#1e2637] mb-2">
                  <Lock className="w-4 h-4 text-[#f95959]" /> Confirm password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm password"
                  className="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm text-[#1e2637] focus:outline-none focus:border-[#f95959]"
                />
              </div>
              <div>
                <label className="flex items-center gap-2 text-sm font-semibold text-[#1e2637] mb-2">
                  Invite code
                </label>
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="Please enter the invitation code (optional)"
                  className="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm text-[#1e2637] focus:outline-none focus:border-[#f95959]"
                />
              </div>
            </>
          )}

          {mode === 'login' ? (
            <label className="flex items-center gap-2 text-xs text-[#768096] cursor-pointer">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="accent-[#f95959] w-4 h-4 rounded-full"
              />
              <span>Remember password</span>
            </label>
          ) : (
            <label className="flex items-center gap-2 text-xs text-[#768096] cursor-pointer">
              <input
                type="checkbox"
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
                className="accent-[#f95959] w-4 h-4 rounded-full"
              />
              <span>I have read and agree <b className="text-[#f95959]">【Privacy Agreement】</b></span>
            </label>
          )}

          <div className="pt-2 space-y-3">
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-full coral-gradient text-white font-bold text-base shadow-md shadow-[#f95959]/30 hover:brightness-105 transition disabled:opacity-50"
            >
              {submitting ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Register'}
            </button>

            <button
              type="button"
              onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}
              className="w-full py-3 rounded-full bg-white border border-[#f95959] text-[#f95959] font-bold text-sm hover:bg-rose-50 transition"
            >
              {mode === 'login' ? 'Register' : 'I have an account  Login'}
            </button>
          </div>
        </form>

        {/* Bottom Customer Service & Forgot Password */}
        <div className="mt-7 flex items-center justify-around text-xs text-[#768096]">
          <button type="button" onClick={() => setError('Please contact Customer Service to reset password.')} className="flex flex-col items-center gap-1.5">
            <div className="w-10 h-10 rounded-full bg-white shadow flex items-center justify-center text-[#f95959]">
              <Lock className="w-5 h-5" />
            </div>
            <span>Forgot password</span>
          </button>
          <button type="button" onClick={() => setError('Customer Service is online 24/7.')} className="flex flex-col items-center gap-1.5">
            <div className="w-10 h-10 rounded-full bg-white shadow flex items-center justify-center text-[#f95959]">
              <Headset className="w-5 h-5" />
            </div>
            <span>Customer Service</span>
          </button>
        </div>

        {/* Demo Quick Login */}
        <div className="mt-6 pt-4 border-t border-slate-200">
          <div className="text-[11px] font-semibold text-[#768096] mb-2">Quick Demo Login</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => quickFill('player1', 'player123', 'email')}
              className="p-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#f95959] text-left shadow-sm"
            >
              <div className="text-xs font-bold text-[#1e2637] flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-[#f95959]" /> Player Demo
              </div>
              <div className="text-[11px] text-[#768096]">player1 / player123</div>
            </button>
            <button
              type="button"
              onClick={() => quickFill('admin', 'admin123', 'email')}
              className="p-2.5 rounded-xl bg-white border border-slate-200 hover:border-emerald-500 text-left shadow-sm"
            >
              <div className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Admin Panel
              </div>
              <div className="text-[11px] text-[#768096]">admin / admin123</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
