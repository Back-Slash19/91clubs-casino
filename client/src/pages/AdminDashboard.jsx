import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Bell,
  LayoutDashboard,
  ArrowDownUp,
  Link2,
  Sliders,
  Users,
  Check,
  X,
  Plus,
  Trash2,
  Gamepad2,
  LogOut,
  Zap,
  History,
  Search,
  RefreshCw
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function AdminDashboard({ onSwitchToUser }) {
  const { logout, socket, addToast } = useAuth();
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [txFilter, setTxFilter] = useState('pending');
  const [txActionId, setTxActionId] = useState(null);
  const [paymentLinks, setPaymentLinks] = useState([]);
  const [users, setUsers] = useState([]);
  const [games, setGames] = useState([]);
  const [betHistory, setBetHistory] = useState({ bets: [], summary: { totalBets: 0, totalWagered: 0, totalPayout: 0, houseNetProfit: 0 } });
  const [betFilters, setBetFilters] = useState({ gameKey: 'all', userId: 'all', status: 'all', search: '' });

  // Payment Link Form
  const [newLink, setNewLink] = useState({
    title: '',
    type: 'upi',
    account_or_url: '',
    qr_url: '',
    instructions: '',
    min_amount: 100,
    max_amount: 100000,
    is_active: true
  });

  // Manual Game Result Inputs & WinGo Live Producer
  const [manualInputs, setManualInputs] = useState({});
  const [wingoLive, setWingoLive] = useState({ variants: [], variantOverrides: {}, periodOverrides: {} });
  const [periodInputs, setPeriodInputs] = useState({});
  const [settings, setSettings] = useState({
    joining_bonus_coins: 200,
    new_user_win_rate: 60,
    min_first_deposit_for_withdraw: 500,
    referral_bonus_coins: 50
  });
  const [referrals, setReferrals] = useState({ referrals: [], pendingCount: 0 });
  const [refFilter, setRefFilter] = useState('all');
  const [refBonusInputs, setRefBonusInputs] = useState({});
  const [promos, setPromos] = useState([]);
  const [newPromo, setNewPromo] = useState({ code: '', bonus_coins: 50, max_uses: 100 });
  const [sentNotifications, setSentNotifications] = useState([]);
  const [newNotif, setNewNotif] = useState({ targetUserId: 'all', title: '', message: '', type: 'system' });

  const loadAll = async () => {
    try {
      const [dash, notifs, txs, links, usr, gms, setRes, promoRes, wingoRes, refRes] = await Promise.all([
        apiFetch('/api/admin/dashboard'),
        apiFetch('/api/admin/notifications'),
        apiFetch(`/api/admin/transactions?status=${txFilter}`),
        apiFetch('/api/admin/payment-links'),
        apiFetch('/api/admin/users'),
        apiFetch('/api/admin/games'),
        apiFetch('/api/admin/settings'),
        apiFetch('/api/admin/promos'),
        apiFetch('/api/admin/wingo/live'),
        apiFetch(`/api/admin/referrals?status=${refFilter}`)
      ]);
      setStats(dash);
      setNotifications(notifs.notifications || []);
      setSentNotifications(notifs.sentNotifications || []);
      setTransactions(txs.transactions || []);
      setPaymentLinks(links.links || []);
      setUsers(usr.users || []);
      setGames(gms.games || []);
      if (setRes.settings) setSettings(setRes.settings);
      setPromos(promoRes.promos || []);
      if (wingoRes) setWingoLive(wingoRes);
      if (refRes) setReferrals(refRes);
    } catch (err) {
      console.error(err);
    }
  };

  const loadBetHistory = async (filters = betFilters) => {
    try {
      const qs = new URLSearchParams({
        gameKey: filters.gameKey || 'all',
        userId: filters.userId || 'all',
        status: filters.status || 'all',
        search: filters.search || ''
      }).toString();
      const res = await apiFetch(`/api/admin/bets?${qs}`);
      setBetHistory(res);
    } catch (err) {
      console.error(err);
    }
  };

  const handleReferralAction = async (id, action, defaultBonus) => {
    try {
      const bonusVal = refBonusInputs[id] !== undefined ? Number(refBonusInputs[id]) : Number(defaultBonus || 50);
      await apiFetch(`/api/admin/referrals/${id}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ bonusCoins: bonusVal })
      });
      addToast(
        action === 'approve' ? 'Referral Succeeded!' : 'Referral Rejected',
        action === 'approve' ? `Credited +₹${bonusVal} to referrer` : 'Referral marked rejected',
        action === 'approve' ? 'success' : 'warning'
      );
      loadAll();
    } catch (err) {
      addToast('Error', err.message, 'warning');
    }
  };

  useEffect(() => {
    loadAll();
  }, [txFilter, refFilter]);

  useEffect(() => {
    if (tab === 'history') {
      loadBetHistory(betFilters);
    }
  }, [tab, betFilters.gameKey, betFilters.userId, betFilters.status]);

  useEffect(() => {
    if (!socket) return;
    const onAdminNotif = () => {
      loadAll();
    };
    const onWingoTick = (tick) => {
      setWingoLive((prev) => ({
        ...prev,
        variants: (prev.variants || []).map((v) =>
          v.variant === tick.variant
            ? { ...v, roundCode: tick.roundCode, secondsLeft: tick.secondsLeft, betsCount: tick.betsCount }
            : v
        )
      }));
    };
    const onWingoResult = () => {
      apiFetch('/api/admin/wingo/live').then(setWingoLive).catch(() => {});
    };
    socket.on('admin:notification', onAdminNotif);
    socket.on('color:tick', onWingoTick);
    socket.on('color:result', onWingoResult);
    return () => {
      socket.off('admin:notification', onAdminNotif);
      socket.off('color:tick', onWingoTick);
      socket.off('color:result', onWingoResult);
    };
  }, [socket, txFilter]);

  const handleTxAction = async (id, action) => {
    if (txActionId) return;
    setTxActionId(id);
    try {
      await apiFetch(`/api/admin/transactions/${id}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ adminNote: action === 'approve' ? 'Verified & Approved' : 'Rejected by Admin' })
      });
      addToast('Updated', `Transaction #${id} ${action}d`, 'success');
      await loadAll();
    } catch (err) {
      addToast('Error', err.message, 'warning');
    } finally {
      setTxActionId(null);
    }
  };

  const handleAddLink = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/payment-links', {
        method: 'POST',
        body: JSON.stringify(newLink)
      });
      setNewLink({ title: '', type: 'upi', account_or_url: '', qr_url: '', instructions: '', min_amount: 100, max_amount: 100000, is_active: true });
      addToast('Saved', 'Payment link added & live in User Panel', 'success');
      loadAll();
    } catch (err) {
      addToast('Error', err.message, 'warning');
    }
  };

  const toggleLinkActive = async (link) => {
    await apiFetch(`/api/admin/payment-links/${link.id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...link, is_active: !link.is_active })
    });
    loadAll();
  };

  const deleteLink = async (id) => {
    await apiFetch(`/api/admin/payment-links/${id}`, { method: 'DELETE' });
    loadAll();
  };

  const updateUser = async (userId, payload) => {
    try {
      await apiFetch(`/api/admin/users/${userId}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      addToast('User Updated', 'User configuration saved', 'success');
      loadAll();
    } catch (err) {
      addToast('Error', err.message, 'warning');
    }
  };

  const saveGameConfig = async (game, overrides = {}) => {
    try {
      await apiFetch(`/api/admin/games/${game.game_key}`, {
        method: 'PUT',
        body: JSON.stringify({ ...game, ...overrides })
      });
      addToast('Game Updated', `${game.display_name} settings saved`, 'success');
      loadAll();
    } catch (err) {
      addToast('Error', err.message, 'warning');
    }
  };

  const setWingoOverride = async ({ variant, periodNumber, number }) => {
    try {
      const res = await apiFetch('/api/admin/wingo/override', {
        method: 'POST',
        body: JSON.stringify({ variant, periodNumber, number })
      });
      setWingoLive((prev) => ({
        ...prev,
        variantOverrides: res.variantOverrides || {},
        periodOverrides: res.periodOverrides || {}
      }));
      addToast(
        'WinGo Result Queued',
        periodNumber ? `Period ${periodNumber} → ${number}` : `WinGo ${variant} next round → ${number}`,
        'success'
      );
    } catch (err) {
      addToast('Error', err.message, 'warning');
    }
  };

  const clearWingoOverride = async ({ variant, periodNumber }) => {
    try {
      const res = await apiFetch('/api/admin/wingo/override', {
        method: 'DELETE',
        body: JSON.stringify({ variant, periodNumber })
      });
      setWingoLive((prev) => ({
        ...prev,
        variantOverrides: res.variantOverrides || {},
        periodOverrides: res.periodOverrides || {}
      }));
      addToast('Cleared', 'WinGo override removed', 'info');
    } catch (err) {
      addToast('Error', err.message, 'warning');
    }
  };

  const setManualResult = async (game) => {
    const val = manualInputs[game.game_key];
    if (val === undefined || val === '') return;
    let manualObj = null;
    if (game.game_key === 'color_prediction' || game.game_key === 'roulette') {
      manualObj = { number: Number(val) };
    } else if (game.game_key === 'crash') {
      manualObj = { crashPoint: Number(val) };
    } else if (game.game_key === 'wheel') {
      manualObj = { segmentIndex: Number(val) };
    } else if (game.game_key === 'mines' || game.game_key === 'dice') {
      manualObj = { outcome: val };
    }
    await saveGameConfig(game, { manual_next_result: manualObj });
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settings)
      });
      setSettings(res.settings);
      addToast('Settings Saved', 'Joining bonus, win rate & withdrawal rules updated!', 'success');
    } catch (err) {
      addToast('Error', err.message, 'warning');
    }
  };

  const markNotifsRead = async () => {
    await apiFetch('/api/admin/notifications/read', { method: 'POST' });
    loadAll();
  };

  const unreadNotifs = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="min-h-screen bg-[#070b12] flex flex-col">
      {/* Admin Header */}
      <header className="sticky top-0 z-40 glass-panel border-b border-emerald-500/20">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="font-bold text-white">RoyalVegas Admin Panel</div>
              <div className="text-[11px] text-emerald-400">Live Controls • Payments • Game Algorithms</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => { setTab('notifications'); markNotifsRead(); }}
              className="relative p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifs > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[10px] font-bold flex items-center justify-center">
                  {unreadNotifs}
                </span>
              )}
            </button>
            <button
              onClick={onSwitchToUser}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold hover:bg-amber-500/30"
            >
              <Gamepad2 className="w-4 h-4" /> User Panel
            </button>
            <button onClick={logout} className="p-2 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-400">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl w-full mx-auto px-4 py-6 flex-1 space-y-6">
        {/* Nav Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'transactions', label: `Approvals (${stats?.pendingDeposits?.c || 0})`, icon: ArrowDownUp },
            { id: 'payments', label: 'Payment Links', icon: Link2 },
            { id: 'games', label: 'Game Results & Algorithms', icon: Sliders },
            { id: 'history', label: 'Player Game History', icon: History },
            { id: 'users', label: 'User Configurations', icon: Users },
            { id: 'referrals', label: `Referrals (${referrals.pendingCount || 0})`, icon: Users },
            { id: 'settings', label: 'Bonus & Withdraw Rules', icon: Zap },
            { id: 'promos', label: 'Coupons & Promo Codes', icon: Plus },
            { id: 'notifications', label: `Notifications (${unreadNotifs})`, icon: Bell }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition ${
                tab === t.id
                  ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                  : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:border-slate-700'
              }`}
            >
              <t.icon className="w-4 h-4" /> {t.label}
            </button>
          ))}
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && stats && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-panel rounded-2xl p-5 border border-slate-800">
              <div className="text-xs text-slate-400">Pending Deposits</div>
              <div className="text-2xl font-black text-amber-400 mt-1">{Number(stats.pendingDeposits?.c || 0)} Requests</div>
              <div className="text-xs text-slate-400 mt-1">{Number(stats.pendingDeposits?.s || 0).toLocaleString()} Coins</div>
            </div>
            <div className="glass-panel rounded-2xl p-5 border border-slate-800">
              <div className="text-xs text-slate-400">Pending Withdrawals</div>
              <div className="text-2xl font-black text-rose-400 mt-1">{Number(stats.pendingWithdraws?.c || 0)} Requests</div>
              <div className="text-xs text-slate-400 mt-1">{Number(stats.pendingWithdraws?.s || 0).toLocaleString()} Coins</div>
            </div>
            <div className="glass-panel rounded-2xl p-5 border border-slate-800">
              <div className="text-xs text-slate-400">Registered Players</div>
              <div className="text-2xl font-black text-white mt-1">{Number(stats.totalUsers || 0)}</div>
              <div className="text-xs text-slate-400 mt-1">Total Wallet Coins: {Number(stats.totalCoins || 0).toLocaleString()}</div>
            </div>
            <div className="glass-panel rounded-2xl p-5 border border-slate-800">
              <div className="text-xs text-slate-400">House Net Profit</div>
              <div className={`text-2xl font-black mt-1 ${Number(stats.houseProfit || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {Number(stats.houseProfit || 0).toLocaleString()} Coins
              </div>
              <div className="text-xs text-slate-400 mt-1">{Number(stats.totalBets || 0)} Total Bets</div>
            </div>
          </div>
        )}

        {/* APPROVALS QUEUE */}
        {tab === 'transactions' && (
          <div className="space-y-4">
            <div className="flex gap-2">
              {['pending', 'approved', 'rejected', 'all'].map((f) => (
                <button
                  key={f}
                  onClick={() => setTxFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize ${
                    txFilter === f ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="glass-panel rounded-2xl border border-slate-800 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-400 border-b border-slate-800 bg-slate-900/60">
                  <tr>
                    <th className="p-3.5">User</th>
                    <th className="p-3.5">Type</th>
                    <th className="p-3.5">Amount</th>
                    <th className="p-3.5">Method / Ref</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="p-3.5">
                        <div className="font-semibold text-white">{tx.username}</div>
                        <div className="text-[11px] text-slate-400">Bal: {tx.user_coins}</div>
                      </td>
                      <td className="p-3.5 capitalize font-medium text-slate-200">{tx.type.replace('_', ' ')}</td>
                      <td className="p-3.5 font-mono font-bold text-amber-300">{tx.amount}</td>
                      <td className="p-3.5">
                        <div className="text-xs text-slate-300">{tx.payment_method_name}</div>
                        <div className="font-mono text-xs text-slate-400">{tx.reference_id}</div>
                      </td>
                      <td className="p-3.5">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          tx.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400'
                          : tx.status === 'rejected' ? 'bg-rose-500/20 text-rose-400'
                          : 'bg-amber-500/20 text-amber-400'
                        }`}>
                          {tx.status}
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        {tx.status === 'pending' && (
                          <div className="inline-flex gap-2">
                            <button
                              disabled={txActionId === tx.id}
                              onClick={() => handleTxAction(tx.id, 'approve')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" /> {txActionId === tx.id ? 'Processing...' : 'Approve'}
                            </button>
                            <button
                              disabled={txActionId === tx.id}
                              onClick={() => handleTxAction(tx.id, 'reject')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-bold hover:bg-rose-500/30 disabled:opacity-50"
                            >
                              <X className="w-3.5 h-3.5" /> Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PAYMENT LINKS */}
        {tab === 'payments' && (
          <div className="grid lg:grid-cols-3 gap-6">
            <form onSubmit={handleAddLink} className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3">
              <h3 className="font-bold text-white flex items-center gap-2"><Plus className="w-4 h-4 text-emerald-400" /> Add Payment Link</h3>
              <input required placeholder="Title (e.g. GPay / Razorpay)" value={newLink.title} onChange={(e) => setNewLink({ ...newLink, title: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white" />
              <select value={newLink.type} onChange={(e) => setNewLink({ ...newLink, type: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white">
                <option value="upi">UPI ID</option>
                <option value="link">Payment Gateway URL</option>
                <option value="crypto">Crypto Wallet</option>
                <option value="bank">Bank Account</option>
              </select>
              <input required placeholder="UPI ID / URL / Wallet Address" value={newLink.account_or_url} onChange={(e) => setNewLink({ ...newLink, account_or_url: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white" />
              <input placeholder="QR Image URL (optional)" value={newLink.qr_url} onChange={(e) => setNewLink({ ...newLink, qr_url: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white" />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" placeholder="Min" value={newLink.min_amount} onChange={(e) => setNewLink({ ...newLink, min_amount: Number(e.target.value) })} className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white" />
                <input type="number" placeholder="Max" value={newLink.max_amount} onChange={(e) => setNewLink({ ...newLink, max_amount: Number(e.target.value) })} className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white" />
              </div>
              <textarea placeholder="Instructions for user" value={newLink.instructions} onChange={(e) => setNewLink({ ...newLink, instructions: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white" rows={2} />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400">
                Save Payment Link
              </button>
            </form>

            <div className="lg:col-span-2 space-y-3">
              {paymentLinks.map((l) => (
                <div key={l.id} className="glass-panel rounded-2xl p-4 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs uppercase font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">{l.type}</span>
                      <span className="font-bold text-white">{l.title}</span>
                    </div>
                    <div className="font-mono text-xs text-slate-300 mt-1">{l.account_or_url}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">Limits: {l.min_amount} - {l.max_amount} Coins</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleLinkActive(l)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${l.is_active ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-400'}`}
                    >
                      {l.is_active ? 'Active' : 'Disabled'}
                    </button>
                    <button onClick={() => deleteLink(l.id)} className="p-2 rounded-lg bg-slate-800 text-rose-400 hover:bg-rose-500/20">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* GAME RESULTS & ALGORITHMS */}
        {tab === 'games' && (
          <div className="space-y-6">
            {/* WinGo Live Period & Variant Result Producer (30s / 1m / 3m / 5m) */}
            <div className="glass-panel rounded-2xl p-5 border border-emerald-500/30 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-white text-lg flex items-center gap-2">
                    <Zap className="w-5 h-5 text-amber-400" />
                    WinGo Period Result Producer (30s / 1m / 3m / 5m)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Each WinGo timer runs independently by Period Number. Click a number (0–9) to set the next result for that specific timer, or target any exact Period Number.
                  </p>
                </div>
                {Object.keys(wingoLive.periodOverrides || {}).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(wingoLive.periodOverrides).map(([p, num]) => (
                      <span key={p} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-mono">
                        {p} → <b>{num}</b>
                        <button onClick={() => clearWingoOverride({ periodNumber: p })} className="text-rose-400 hover:text-rose-300">✕</button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3">
                {(wingoLive.variants || []).map((v) => {
                  const queuedNum = wingoLive.variantOverrides?.[v.variant];
                  const pInput = periodInputs[v.variant] || { period: '', number: '' };
                  const mm = String(Math.floor((v.secondsLeft || 0) / 60)).padStart(2, '0');
                  const ss = String((v.secondsLeft || 0) % 60).padStart(2, '0');
                  return (
                    <div key={v.variant} className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-black text-white text-sm uppercase">WinGo {v.variant}</div>
                          <div className="font-mono text-[11px] text-emerald-400">{v.roundCode}</div>
                        </div>
                        <div className="text-right">
                          <div className={`font-mono font-black text-base ${v.secondsLeft <= 5 ? 'text-rose-400' : 'text-amber-300'}`}>
                            {mm}:{ss}
                          </div>
                          <div className="text-[10px] text-slate-400">{v.betsCount} bets • ₹{v.totalStake}</div>
                        </div>
                      </div>

                      {queuedNum !== undefined && (
                        <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300">
                          <span>Next {v.variant} forced: <b className="text-white">{queuedNum}</b></span>
                          <button onClick={() => clearWingoOverride({ variant: v.variant })} className="text-rose-400 text-[11px]">Clear</button>
                        </div>
                      )}

                      <div>
                        <div className="text-[11px] text-slate-400 mb-1.5">Quick Set Next {v.variant} Result:</div>
                        <div className="grid grid-cols-5 gap-1.5">
                          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
                            const bg =
                              n === 0
                                ? 'bg-gradient-to-br from-rose-500 to-purple-600'
                                : n === 5
                                ? 'bg-gradient-to-br from-emerald-500 to-purple-600'
                                : n % 2 === 1
                                ? 'bg-emerald-600'
                                : 'bg-rose-600';
                            return (
                              <button
                                key={n}
                                onClick={() => setWingoOverride({ variant: v.variant, number: n })}
                                className={`h-7 rounded-md text-white font-black text-xs hover:brightness-110 transition ${bg} ${
                                  queuedNum === n ? 'ring-2 ring-amber-300' : ''
                                }`}
                              >
                                {n}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Target Specific Period Number */}
                      <div className="pt-2 border-t border-slate-800 space-y-1.5">
                        <div className="text-[10px] text-slate-400">Or Queue Exact Period Number:</div>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            placeholder={v.roundCode}
                            value={pInput.period}
                            onChange={(e) => setPeriodInputs({ ...periodInputs, [v.variant]: { ...pInput, period: e.target.value } })}
                            className="flex-1 min-w-0 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[11px] font-mono text-white"
                          />
                          <input
                            type="number"
                            min={0}
                            max={9}
                            placeholder="0-9"
                            value={pInput.number}
                            onChange={(e) => setPeriodInputs({ ...periodInputs, [v.variant]: { ...pInput, number: e.target.value } })}
                            className="w-12 px-1.5 py-1 rounded bg-slate-950 border border-slate-700 text-[11px] font-mono text-white text-center"
                          />
                          <button
                            onClick={() =>
                              setWingoOverride({
                                periodNumber: (pInput.period || v.roundCode).trim(),
                                number: pInput.number === '' ? 0 : Number(pInput.number)
                              })
                            }
                            className="px-2 py-1 rounded bg-amber-500 text-slate-950 text-[11px] font-bold"
                          >
                            Set
                          </button>
                        </div>
                      </div>

                      {/* Recent 5 Results */}
                      <div className="pt-1 flex items-center justify-between gap-1">
                        <span className="text-[10px] text-slate-500">Recent:</span>
                        <div className="flex gap-1">
                          {(v.recent || []).map((r) => (
                            <span
                              key={r.round_code}
                              title={r.round_code}
                              className={`w-5 h-5 rounded-full text-[10px] font-black text-white flex items-center justify-center ${
                                r.result?.number === 0 || r.result?.number === 5
                                  ? 'bg-purple-600'
                                  : r.result?.number % 2 === 1
                                  ? 'bg-emerald-600'
                                  : 'bg-rose-600'
                              }`}
                            >
                              {r.result?.number}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
            {games.map((g) => (
              <div key={g.game_key} className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-white text-lg">{g.display_name}</h3>
                    <span className="text-xs font-mono text-slate-400">{g.game_key}</span>
                  </div>
                  <button
                    onClick={() => saveGameConfig(g, { is_enabled: !g.is_enabled })}
                    className={`px-3 py-1 rounded-lg text-xs font-bold ${g.is_enabled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}
                  >
                    {g.is_enabled ? 'ENABLED' : 'DISABLED'}
                  </button>
                </div>

                {/* Algorithm Settings */}
                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <label className="text-slate-400 block mb-1">Algorithm</label>
                    <select
                      value={g.algorithm}
                      onChange={(e) => saveGameConfig(g, { algorithm: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                    >
                      <option value="least_bet">Least-Bet (House Wins)</option>
                      <option value="win_rate">Variable Win Rate %</option>
                      <option value="period_hash">Period-Seeded Deterministic</option>
                      <option value="house_edge">House Edge %</option>
                      <option value="random">Pure Random</option>
                      <option value="high_rtp">High RTP</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">House Edge %</label>
                    <input
                      type="number"
                      step="0.5"
                      defaultValue={g.house_edge}
                      onBlur={(e) => saveGameConfig(g, { house_edge: Number(e.target.value) })}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Target Win %</label>
                    <input
                      type="number"
                      step="1"
                      defaultValue={g.win_rate}
                      onBlur={(e) => saveGameConfig(g, { win_rate: Number(e.target.value) })}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
                    />
                  </div>
                </div>

                {/* Manual Next Result Override */}
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-amber-300 flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5" /> Force Next Round Result
                    </span>
                    {g.manual_next_result && (
                      <span className="font-mono text-emerald-400">
                        Queued: {JSON.stringify(g.manual_next_result)}
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {(g.game_key === 'color_prediction' || g.game_key === 'roulette') && (
                      <input
                        type="number"
                        min={0}
                        max={g.game_key === 'color_prediction' ? 9 : 36}
                        placeholder={g.game_key === 'color_prediction' ? 'Number 0-9' : 'Number 0-36'}
                        value={manualInputs[g.game_key] ?? ''}
                        onChange={(e) => setManualInputs({ ...manualInputs, [g.game_key]: e.target.value })}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                      />
                    )}
                    {g.game_key === 'crash' && (
                      <input
                        type="number"
                        step="0.05"
                        min={1}
                        placeholder="Crash Multiplier (e.g. 1.25 or 15.0)"
                        value={manualInputs[g.game_key] ?? ''}
                        onChange={(e) => setManualInputs({ ...manualInputs, [g.game_key]: e.target.value })}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                      />
                    )}
                    {(g.game_key === 'mines' || g.game_key === 'dice') && (
                      <select
                        value={manualInputs[g.game_key] ?? ''}
                        onChange={(e) => setManualInputs({ ...manualInputs, [g.game_key]: e.target.value })}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                      >
                        <option value="">Select Next Outcome...</option>
                        <option value="win">Force Player WIN</option>
                        <option value="lose">Force Player LOSE</option>
                      </select>
                    )}
                    {g.game_key === 'wheel' && (
                      <select
                        value={manualInputs[g.game_key] ?? ''}
                        onChange={(e) => setManualInputs({ ...manualInputs, [g.game_key]: e.target.value })}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                      >
                        <option value="">Select Segment...</option>
                        {(g.custom_params?.segments || []).map((s, idx) => (
                          <option key={idx} value={idx}>{s.label} ({s.multiplier}x)</option>
                        ))}
                      </select>
                    )}
                    <button
                      onClick={() => setManualResult(g)}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold hover:brightness-110"
                    >
                      Set Next
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        )}

        {/* PLAYER GAME HISTORY (EVERY PLAYER, EVERY GAME) */}
        {tab === 'history' && (
          <div className="space-y-4">
            {/* Summary KPIs */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="glass-panel rounded-2xl p-4 border border-slate-800">
                <div className="text-xs text-slate-400">Filtered Bets</div>
                <div className="text-2xl font-black text-white mt-1">{betHistory.summary?.totalBets || 0}</div>
              </div>
              <div className="glass-panel rounded-2xl p-4 border border-slate-800">
                <div className="text-xs text-slate-400">Total Wagered</div>
                <div className="text-2xl font-black text-amber-400 mt-1">₹{Number(betHistory.summary?.totalWagered || 0).toFixed(2)}</div>
              </div>
              <div className="glass-panel rounded-2xl p-4 border border-slate-800">
                <div className="text-xs text-slate-400">Total Paid Out</div>
                <div className="text-2xl font-black text-rose-400 mt-1">₹{Number(betHistory.summary?.totalPayout || 0).toFixed(2)}</div>
              </div>
              <div className="glass-panel rounded-2xl p-4 border border-slate-800">
                <div className="text-xs text-slate-400">House Net P&amp;L</div>
                <div className={`text-2xl font-black mt-1 ${(betHistory.summary?.houseNetProfit || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  ₹{Number(betHistory.summary?.houseNetProfit || 0).toFixed(2)}
                </div>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="glass-panel rounded-2xl p-4 border border-slate-800 flex flex-wrap items-center gap-3">
              <select
                value={betFilters.userId}
                onChange={(e) => setBetFilters({ ...betFilters, userId: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
              >
                <option value="all">All Players</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{u.username} ({u.phone})</option>
                ))}
              </select>

              <select
                value={betFilters.gameKey}
                onChange={(e) => setBetFilters({ ...betFilters, gameKey: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
              >
                <option value="all">All Games</option>
                <option value="color_prediction">WinGo (Color Prediction)</option>
                <option value="crash">Aviator (Crash)</option>
                <option value="mines">Mines</option>
                <option value="dice">Dice</option>
                <option value="wheel">Wheel of Fortune</option>
                <option value="roulette">Roulette</option>
                <option value="k3">K3 Lotre</option>
                <option value="5d">5D Lotre</option>
                <option value="trx_wingo">TRX WinGo</option>
                <option value="motorace">MotoRace</option>
              </select>

              <select
                value={betFilters.status}
                onChange={(e) => setBetFilters({ ...betFilters, status: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
              >
                <option value="all">All Outcomes</option>
                <option value="won">Won Only</option>
                <option value="lost">Lost Only</option>
              </select>

              <div className="flex-1 min-w-[200px] flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700">
                <Search className="w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={betFilters.search}
                  onChange={(e) => setBetFilters({ ...betFilters, search: e.target.value })}
                  onKeyDown={(e) => { if (e.key === 'Enter') loadBetHistory(betFilters); }}
                  placeholder="Search player, phone, or period..."
                  className="flex-1 bg-transparent text-xs text-white outline-none"
                />
              </div>

              <button
                onClick={() => loadBetHistory(betFilters)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold hover:brightness-110"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>

            {/* Bets Table */}
            <div className="glass-panel rounded-2xl border border-slate-800 overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-slate-400 border-b border-slate-800 bg-slate-900/60">
                  <tr>
                    <th className="p-3">Player</th>
                    <th className="p-3">Game</th>
                    <th className="p-3">Period / Round</th>
                    <th className="p-3">Choice</th>
                    <th className="p-3">Outcome</th>
                    <th className="p-3">Stake</th>
                    <th className="p-3">Payout</th>
                    <th className="p-3">Net P&amp;L</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {(betHistory.bets || []).length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-slate-400">No player bets found for these filters.</td>
                    </tr>
                  ) : (
                    betHistory.bets.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-900/40">
                        <td className="p-3">
                          <div className="font-bold text-white">{b.username || `User #${b.user_id}`}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{b.phone}</div>
                        </td>
                        <td className="p-3 uppercase font-semibold text-emerald-400">
                          {b.game_key.replace('_', ' ')}
                        </td>
                        <td className="p-3 font-mono text-slate-300">{b.round_code || '—'}</td>
                        <td className="p-3 font-mono text-slate-300 max-w-[160px] truncate" title={JSON.stringify(b.choice)}>
                          {b.choice?.variant ? `[${b.choice.variant}] ` : ''}
                          {b.choice?.value !== undefined ? `${b.choice.betType || ''}:${b.choice.value}` : JSON.stringify(b.choice)}
                        </td>
                        <td className="p-3 font-mono text-slate-300 max-w-[160px] truncate" title={JSON.stringify(b.outcome)}>
                          {b.outcome?.number !== undefined
                            ? `#${b.outcome.number} (${(b.outcome.colors || []).join('/')})`
                            : b.outcome?.crashPoint !== undefined
                            ? `${b.outcome.crashPoint}x`
                            : JSON.stringify(b.outcome)}
                        </td>
                        <td className="p-3 font-mono text-white">₹{Number(b.bet_amount).toFixed(2)}</td>
                        <td className="p-3 font-mono text-amber-300">₹{Number(b.payout).toFixed(2)}</td>
                        <td className={`p-3 font-mono font-bold ${b.net_profit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {b.net_profit >= 0 ? `+₹${Number(b.net_profit).toFixed(2)}` : `-₹${Math.abs(Number(b.net_profit)).toFixed(2)}`}
                        </td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            b.status === 'won' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                          }`}>
                            {b.status}
                          </span>
                        </td>
                        <td className="p-3 text-slate-400 whitespace-nowrap">{b.created_at}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* USER CONFIGURATIONS */}
        {tab === 'users' && (
          <div className="glass-panel rounded-2xl border border-slate-800 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-400 border-b border-slate-800 bg-slate-900/60">
                <tr>
                  <th className="p-3.5">User</th>
                  <th className="p-3.5">Coins</th>
                  <th className="p-3.5">Adjust Coins</th>
                  <th className="p-3.5">Win Rate % Override</th>
                  <th className="p-3.5">Max Bet</th>
                  <th className="p-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="p-3.5">
                      <div className="font-semibold text-white">{u.username} <span className="text-[10px] text-slate-400">({u.role})</span></div>
                      <div className="text-xs text-slate-400">{u.email}</div>
                    </td>
                    <td className="p-3.5 font-mono font-bold text-amber-300">{u.coins.toLocaleString()}</td>
                    <td className="p-3.5">
                      <div className="flex gap-1">
                        <button onClick={() => updateUser(u.id, { coinAdjustment: 500 })} className="px-2 py-1 rounded bg-emerald-500/20 text-emerald-300 text-xs font-bold">+500</button>
                        <button onClick={() => updateUser(u.id, { coinAdjustment: -500 })} className="px-2 py-1 rounded bg-rose-500/20 text-rose-300 text-xs font-bold">-500</button>
                      </div>
                    </td>
                    <td className="p-3.5">
                      <input
                        type="number"
                        placeholder="Auto"
                        defaultValue={u.win_rate_override ?? ''}
                        onBlur={(e) => updateUser(u.id, { win_rate_override: e.target.value })}
                        className="w-20 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono"
                      />
                    </td>
                    <td className="p-3.5">
                      <input
                        type="number"
                        defaultValue={u.max_bet}
                        onBlur={(e) => updateUser(u.id, { max_bet: Number(e.target.value) })}
                        className="w-24 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono"
                      />
                    </td>
                    <td className="p-3.5">
                      <select
                        value={u.status}
                        onChange={(e) => updateUser(u.id, { status: e.target.value })}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                      >
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                        <option value="banned">Banned</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* REFERRALS APPROVALS */}
        {tab === 'referrals' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                {['all', 'pending', 'approved', 'rejected'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setRefFilter(st)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize border ${
                      refFilter === st
                        ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                        : 'bg-slate-900 text-slate-300 border-slate-800'
                    }`}
                  >
                    {st === 'approved' ? 'Succeeded' : st}
                  </button>
                ))}
              </div>
              <button
                onClick={loadAll}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 text-xs text-slate-200 hover:bg-slate-700"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>

            <div className="glass-panel rounded-2xl border border-slate-800 overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-slate-400 border-b border-slate-800 bg-slate-900/60">
                  <tr>
                    <th className="p-3.5">Referrer</th>
                    <th className="p-3.5">Referral ID Used</th>
                    <th className="p-3.5">Referred Player</th>
                    <th className="p-3.5">Player Activity</th>
                    <th className="p-3.5">Reward (₹)</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {(referrals.referrals || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400">No referral records found.</td>
                    </tr>
                  ) : (
                    referrals.referrals.map((r) => (
                      <tr key={r.id}>
                        <td className="p-3.5">
                          <div className="font-bold text-white">{r.referrer_username}</div>
                          <div className="text-[11px] text-slate-400">{r.referrer_phone}</div>
                        </td>
                        <td className="p-3.5 font-mono font-bold text-amber-300">{r.referral_code}</td>
                        <td className="p-3.5">
                          <div className="font-bold text-white">{r.referred_username}</div>
                          <div className="text-[11px] text-slate-400">{r.referred_phone}</div>
                        </td>
                        <td className="p-3.5 text-slate-300">
                          <div>Deposited: <b className="text-emerald-400">₹{Number(r.referred_total_deposited || 0).toFixed(0)}</b></div>
                          <div>Wagered: <b className="text-slate-200">₹{Number(r.referred_total_wagered || 0).toFixed(0)}</b></div>
                        </td>
                        <td className="p-3.5">
                          {r.status === 'pending' ? (
                            <input
                              type="number"
                              min={0}
                              value={refBonusInputs[r.id] ?? r.bonus_coins}
                              onChange={(e) => setRefBonusInputs({ ...refBonusInputs, [r.id]: e.target.value })}
                              className="w-20 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono"
                            />
                          ) : (
                            <span className="font-mono font-bold text-amber-300">₹{Number(r.bonus_coins || 0).toFixed(2)}</span>
                          )}
                        </td>
                        <td className="p-3.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            r.status === 'approved'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : r.status === 'rejected'
                              ? 'bg-rose-500/20 text-rose-400'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}>
                            {r.status === 'approved' ? 'Succeeded' : r.status}
                          </span>
                        </td>
                        <td className="p-3.5">
                          {r.status === 'pending' ? (
                            <div className="flex gap-1.5">
                              <button
                                onClick={() => handleReferralAction(r.id, 'approve', r.bonus_coins)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold hover:brightness-110 flex items-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" /> Approve
                              </button>
                              <button
                                onClick={() => handleReferralAction(r.id, 'reject', r.bonus_coins)}
                                className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 font-bold hover:bg-rose-500/30 flex items-center gap-1"
                              >
                                <X className="w-3.5 h-3.5" /> Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-500 text-[11px]">{r.admin_note || 'Processed'}</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* BONUS & WITHDRAWAL RULES */}
        {tab === 'settings' && (
          <form onSubmit={saveSettings} className="glass-panel rounded-2xl p-6 border border-slate-800 max-w-2xl space-y-5">
            <div>
              <h3 className="text-lg font-bold text-white">New User Bonus & Withdrawal Rules</h3>
              <p className="text-xs text-slate-400 mt-1">
                Configure variable joining bonus coins, default new-user win rate %, and first-deposit requirement for withdrawals.
              </p>
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Joining Bonus (Coins)</label>
                <input
                  type="number"
                  min={0}
                  value={settings.joining_bonus_coins}
                  onChange={(e) => setSettings({ ...settings, joining_bonus_coins: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">New User Win Rate (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={settings.new_user_win_rate}
                  onChange={(e) => setSettings({ ...settings, new_user_win_rate: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Min 1st Deposit to Withdraw</label>
                <input
                  type="number"
                  min={0}
                  value={settings.min_first_deposit_for_withdraw}
                  onChange={(e) => setSettings({ ...settings, min_first_deposit_for_withdraw: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Default Referral Bonus (Coins)</label>
                <input
                  type="number"
                  min={0}
                  value={settings.referral_bonus_coins ?? 50}
                  onChange={(e) => setSettings({ ...settings, referral_bonus_coins: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono"
                />
              </div>
            </div>
            <button type="submit" className="px-6 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400">
              Save Platform Rules
            </button>
          </form>
        )}

        {/* COUPONS & PROMO CODES */}
        {tab === 'promos' && (
          <div className="grid lg:grid-cols-3 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiFetch('/api/admin/promos', { method: 'POST', body: JSON.stringify(newPromo) });
                  setNewPromo({ code: '', bonus_coins: 50, max_uses: 100 });
                  addToast('Created', 'Promo code is now live!', 'success');
                  loadAll();
                } catch (err) {
                  addToast('Error', err.message, 'warning');
                }
              }}
              className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3"
            >
              <h3 className="font-bold text-white">Create Coupon / Promo Code</h3>
              <input
                required
                placeholder="Code (e.g. BONUS200)"
                value={newPromo.code}
                onChange={(e) => setNewPromo({ ...newPromo, code: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white uppercase font-mono"
              />
              <input
                type="number"
                required
                min={1}
                placeholder="Bonus Coins (₹)"
                value={newPromo.bonus_coins}
                onChange={(e) => setNewPromo({ ...newPromo, bonus_coins: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white font-mono"
              />
              <input
                type="number"
                required
                min={1}
                placeholder="Max Uses"
                value={newPromo.max_uses}
                onChange={(e) => setNewPromo({ ...newPromo, max_uses: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white font-mono"
              />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400">
                Create Promo Code
              </button>
            </form>

            <div className="lg:col-span-2 space-y-3">
              {promos.map((p) => (
                <div key={p.id} className="glass-panel rounded-2xl p-4 border border-slate-800 flex items-center justify-between">
                  <div>
                    <div className="font-mono font-black text-amber-300 text-base">{p.code}</div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      Reward: <b className="text-emerald-400">₹{p.bonus_coins}</b> • Used: {p.used_count} / {p.max_uses}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={async () => {
                        await apiFetch(`/api/admin/promos/${p.id}`, { method: 'PUT', body: JSON.stringify({ is_active: !p.is_active }) });
                        loadAll();
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-bold ${p.is_active ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-400'}`}
                    >
                      {p.is_active ? 'Active' : 'Disabled'}
                    </button>
                    <button
                      onClick={async () => {
                        await apiFetch(`/api/admin/promos/${p.id}`, { method: 'DELETE' });
                        loadAll();
                      }}
                      className="p-2 rounded-lg bg-slate-800 text-rose-400 hover:bg-rose-500/20"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ADMIN NOTIFICATION CENTER */}
        {tab === 'notifications' && (
          <div className="grid lg:grid-cols-3 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiFetch('/api/admin/notifications/send', {
                    method: 'POST',
                    body: JSON.stringify(newNotif)
                  });
                  setNewNotif({ targetUserId: 'all', title: '', message: '', type: 'system' });
                  addToast('Notification Sent', 'Delivered live to user notification center!', 'success');
                  loadAll();
                } catch (err) {
                  addToast('Error', err.message, 'warning');
                }
              }}
              className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3 h-fit"
            >
              <h3 className="font-bold text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-emerald-400" /> Send Notification to Users
              </h3>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Recipient</label>
                <select
                  value={newNotif.targetUserId}
                  onChange={(e) => setNewNotif({ ...newNotif, targetUserId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                >
                  <option value="all">All Users (Broadcast)</option>
                  {users.filter((u) => u.role === 'user').map((u) => (
                    <option key={u.id} value={u.id}>{u.username} (ID #{u.id})</option>
                  ))}
                </select>
              </div>
              <input
                required
                placeholder="Notification Title"
                value={newNotif.title}
                onChange={(e) => setNewNotif({ ...newNotif, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              />
              <textarea
                required
                rows={3}
                placeholder="Message to user(s)..."
                value={newNotif.message}
                onChange={(e) => setNewNotif({ ...newNotif, message: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400">
                Send Notification
              </button>
            </form>

            <div className="lg:col-span-2 space-y-4">
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-400">Incoming Admin Alerts</div>
                {notifications.length === 0 ? (
                  <div className="text-xs text-slate-500">No admin alerts yet</div>
                ) : (
                  notifications.map((n) => (
                    <div key={n.id} className="glass-panel rounded-xl p-3.5 border border-slate-800 flex justify-between items-center">
                      <div>
                        <div className="font-semibold text-white text-sm">{n.title}</div>
                        <div className="text-xs text-slate-300 mt-0.5">{n.message}</div>
                      </div>
                      <span className="text-[11px] text-slate-500">{n.created_at}</span>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">Sent to Users</div>
                {sentNotifications.length === 0 ? (
                  <div className="text-xs text-slate-500">No user notifications sent yet</div>
                ) : (
                  sentNotifications.slice(0, 15).map((n) => (
                    <div key={n.id} className="glass-panel rounded-xl p-3.5 border border-slate-800 flex justify-between items-center">
                      <div>
                        <div className="font-semibold text-white text-sm">
                          {n.title}{' '}
                          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 ml-1">
                            {n.target_user_id ? `User #${n.target_user_id}` : 'ALL USERS'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-300 mt-0.5">{n.message}</div>
                      </div>
                      <span className="text-[11px] text-slate-500">{n.created_at}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
