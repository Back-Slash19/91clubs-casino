import React, { useEffect, useRef, useState, useCallback } from 'react';
import { History, ChevronDown, ChevronUp, Users, Trophy, User } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

const QUICK_AMOUNTS = [100, 200, 500, 1000];

function multBadgeClass(cp) {
  if (cp >= 10) return 'bg-[#c017b4]/20 text-[#f472d0] border border-[#c017b4]/50';
  if (cp >= 2) return 'bg-[#913ef8]/20 text-[#b78bfa] border border-[#913ef8]/45';
  return 'bg-[#34b4ff]/15 text-[#34b4ff] border border-[#34b4ff]/35';
}

function BetPanel({
  slot,
  phase,
  multiplier,
  bet,
  config,
  setConfig,
  onPlaceBet,
  onCancelBet,
  onCashOut
}) {
  const { mode, amount, autoBet, autoCashoutOn, autoCashoutVal } = config;
  const isBetting = phase === 'betting';
  const isFlying = phase === 'flying';

  const adjustAmount = (delta) => {
    setConfig((prev) => ({
      ...prev,
      amount: Math.max(10, Number(prev.amount || 0) + delta)
    }));
  };

  return (
    <div className="rounded-2xl bg-[#1b1c24] border border-[#2c2d3a] p-3 space-y-2.5 shadow-lg">
      {/* Bet / Auto Segmented Switch */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-full bg-[#111217] p-0.5 border border-[#2c2d3a]">
          {['bet', 'auto'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setConfig((prev) => ({ ...prev, mode: m }))}
              className={`px-4 py-1 rounded-full text-xs font-bold capitalize transition ${
                mode === m ? 'bg-[#2c2d3a] text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {m === 'bet' ? 'Bet' : 'Auto'}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-bold text-slate-400">Panel {slot}</span>
      </div>

      {/* Main Controls Row */}
      <div className="grid grid-cols-12 gap-2.5 items-stretch">
        {/* Left: Amount Stepper + Presets */}
        <div className="col-span-6 space-y-1.5">
          <div className="flex items-center justify-between bg-[#111217] border border-[#2c2d3a] rounded-full px-2 py-1">
            <button
              type="button"
              disabled={Boolean(bet)}
              onClick={() => adjustAmount(-10)}
              className="w-6 h-6 rounded-full bg-[#2c2d3a] text-white font-black text-sm flex items-center justify-center disabled:opacity-40"
            >
              −
            </button>
            <input
              type="number"
              min={10}
              value={amount}
              disabled={Boolean(bet)}
              onChange={(e) => setConfig((prev) => ({ ...prev, amount: Math.max(1, Number(e.target.value)) }))}
              className="w-16 bg-transparent text-center text-white font-mono font-bold text-sm focus:outline-none disabled:opacity-60"
            />
            <button
              type="button"
              disabled={Boolean(bet)}
              onClick={() => adjustAmount(10)}
              className="w-6 h-6 rounded-full bg-[#2c2d3a] text-white font-black text-sm flex items-center justify-center disabled:opacity-40"
            >
              +
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1">
            {QUICK_AMOUNTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={Boolean(bet)}
                onClick={() => setConfig((prev) => ({ ...prev, amount: q }))}
                className="py-1 rounded-full bg-[#252632] hover:bg-[#313344] text-[11px] font-bold text-slate-200 disabled:opacity-40 transition"
              >
                ₹{q}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Action Button (BET / CANCEL / CASH OUT) */}
        <div className="col-span-6 flex">
          {isFlying && bet && !bet.cashedOut ? (
            <button
              type="button"
              onClick={() => onCashOut(slot)}
              className="w-full rounded-2xl bg-gradient-to-b from-[#f59e0b] to-[#d97706] hover:brightness-110 text-slate-950 font-black flex flex-col items-center justify-center shadow-lg shadow-amber-500/20 transition py-2"
            >
              <span className="text-xs uppercase tracking-wider">Cash Out</span>
              <span className="text-lg font-mono">₹{(bet.amount * multiplier).toFixed(2)}</span>
            </button>
          ) : bet && isBetting ? (
            <button
              type="button"
              onClick={() => onCancelBet(slot)}
              className="w-full rounded-2xl bg-gradient-to-b from-[#ef4444] to-[#b91c1c] hover:brightness-110 text-white font-black flex flex-col items-center justify-center shadow-lg shadow-rose-500/20 transition py-2"
            >
              <span className="text-sm uppercase tracking-wider">Cancel</span>
              <span className="text-xs font-medium opacity-90">₹{bet.amount} Placed</span>
            </button>
          ) : bet && bet.cashedOut ? (
            <div className="w-full rounded-2xl bg-[#183824] border border-emerald-500/40 text-emerald-300 font-bold flex flex-col items-center justify-center py-2">
              <span className="text-xs uppercase">Cashed {bet.cashoutMultiplier}x</span>
              <span className="text-base font-mono font-black">+₹{bet.payout}</span>
            </div>
          ) : bet && !isBetting ? (
            <div className="w-full rounded-2xl bg-[#252632] border border-slate-700 text-slate-300 font-bold flex flex-col items-center justify-center py-2">
              <span className="text-xs uppercase">Waiting...</span>
              <span className="text-xs opacity-75">₹{bet.amount}</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={!isBetting}
              onClick={() => onPlaceBet(slot)}
              className="w-full rounded-2xl bg-gradient-to-b from-[#28a745] to-[#1e7e34] hover:brightness-110 text-white font-black flex flex-col items-center justify-center shadow-lg shadow-emerald-600/25 disabled:opacity-40 transition py-2"
            >
              <span className="text-base uppercase tracking-wide">Bet</span>
              <span className="text-xs font-mono opacity-95">₹{Number(amount || 0).toFixed(2)}</span>
            </button>
          )}
        </div>
      </div>

      {/* Auto Mode Options */}
      {mode === 'auto' && (
        <div className="pt-2 border-t border-[#2c2d3a] flex flex-wrap items-center justify-between gap-2 text-xs">
          <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoBet}
              onChange={(e) => setConfig((prev) => ({ ...prev, autoBet: e.target.checked }))}
              className="accent-emerald-500 w-4 h-4"
            />
            <span className="font-semibold">Auto Bet</span>
          </label>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoCashoutOn}
                onChange={(e) => setConfig((prev) => ({ ...prev, autoCashoutOn: e.target.checked }))}
                className="accent-emerald-500 w-4 h-4"
              />
              <span className="font-semibold">Auto Cash Out</span>
            </label>
            <div className="flex items-center bg-[#111217] border border-[#2c2d3a] rounded-full px-2 py-0.5">
              <input
                type="number"
                step="0.1"
                min="1.01"
                disabled={!autoCashoutOn}
                value={autoCashoutVal}
                onChange={(e) => setConfig((prev) => ({ ...prev, autoCashoutVal: e.target.value }))}
                className="w-12 bg-transparent text-center text-white font-mono text-xs focus:outline-none disabled:opacity-40"
              />
              <span className="text-slate-400 text-xs font-bold">x</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CrashGame() {
  const { socket, addToast, refreshUser } = useAuth();
  const [state, setState] = useState({
    roundCode: '---',
    phase: 'betting',
    countdown: 8,
    multiplier: 1.0,
    crashPoint: null,
    activePlayers: []
  });
  const [myBets, setMyBets] = useState({ 1: null, 2: null });
  const [recent, setRecent] = useState([]);
  const [historyRows, setHistoryRows] = useState([]);
  const [showAllRecent, setShowAllRecent] = useState(false);
  const [listTab, setListTab] = useState('all'); // 'all' | 'my' | 'top'

  const [panel1, setPanel1] = useState({
    mode: 'bet',
    amount: 100,
    autoBet: false,
    autoCashoutOn: false,
    autoCashoutVal: '2.00'
  });
  const [panel2, setPanel2] = useState({
    mode: 'bet',
    amount: 200,
    autoBet: false,
    autoCashoutOn: true,
    autoCashoutVal: '2.00'
  });

  const panel1Ref = useRef(panel1);
  const panel2Ref = useRef(panel2);
  panel1Ref.current = panel1;
  panel2Ref.current = panel2;

  const canvasRef = useRef(null);

  const loadPersonalHistory = useCallback(() => {
    apiFetch('/api/games/history')
      .then((d) => setHistoryRows((d.bets || []).filter((b) => b.game_key === 'crash')))
      .catch(() => {});
  }, []);

  useEffect(() => {
    apiFetch('/api/games/crash/state')
      .then((d) => {
        setState((prev) => ({ ...prev, ...d }));
        setMyBets(d.myBets || { 1: d.myBet || null, 2: null });
        setRecent(d.recent || []);
      })
      .catch(console.error);
    loadPersonalHistory();
  }, [loadPersonalHistory]);

  const placeBet = useCallback(async (slot, overrideCfg = null) => {
    const cfg = overrideCfg || (slot === 1 ? panel1Ref.current : panel2Ref.current);
    try {
      const autoCashout = cfg.autoCashoutOn ? Number(cfg.autoCashoutVal) : null;
      const res = await apiFetch('/api/games/crash/bet', {
        method: 'POST',
        body: JSON.stringify({
          slot,
          amount: Number(cfg.amount),
          autoCashout
        })
      });
      setMyBets((prev) => ({ ...prev, [slot]: res.bet }));
      refreshUser();
      addToast(`Bet ${slot} Locked`, `₹${cfg.amount} on Aviator`, 'info');
    } catch (err) {
      addToast('Error', err.message, 'warning');
    }
  }, [addToast, refreshUser]);

  const cancelBet = async (slot) => {
    try {
      await apiFetch('/api/games/crash/cancel', {
        method: 'POST',
        body: JSON.stringify({ slot })
      });
      setMyBets((prev) => ({ ...prev, [slot]: null }));
      refreshUser();
      addToast('Cancelled', `Bet ${slot} refunded`, 'info');
    } catch (err) {
      addToast('Cancel Failed', err.message, 'warning');
    }
  };

  const cashOut = async (slot) => {
    try {
      const res = await apiFetch('/api/games/crash/cashout', {
        method: 'POST',
        body: JSON.stringify({ slot })
      });
      setMyBets((prev) => ({ ...prev, [slot]: res.bet }));
      refreshUser();
      loadPersonalHistory();
      addToast('Cashed Out!', `Panel ${slot}: +₹${res.bet.payout} at ${res.bet.cashoutMultiplier}x!`, 'success');
    } catch (err) {
      addToast('Cashout Failed', err.message, 'warning');
    }
  };

  useEffect(() => {
    if (!socket) return;
    const onState = (d) => {
      setState((prev) => {
        if (prev.phase !== 'crashed' && d.phase === 'crashed') {
          setRecent((r) => [{ round_code: d.roundCode, result: { crashPoint: d.crashPoint } }, ...r].slice(0, 24));
          refreshUser();
          loadPersonalHistory();
        }
        if (prev.roundCode !== d.roundCode) {
          setMyBets({ 1: null, 2: null });
          if (d.phase === 'betting') {
            if (panel1Ref.current.mode === 'auto' && panel1Ref.current.autoBet) {
              setTimeout(() => placeBet(1, panel1Ref.current), 250);
            }
            if (panel2Ref.current.mode === 'auto' && panel2Ref.current.autoBet) {
              setTimeout(() => placeBet(2, panel2Ref.current), 350);
            }
          }
        }
        return d;
      });
    };
    const onAutoCashout = ({ slot, bet }) => {
      setMyBets((prev) => ({ ...prev, [slot]: bet }));
      refreshUser();
      loadPersonalHistory();
      addToast('Auto Cashout!', `Panel ${slot}: +₹${bet.payout} at ${bet.cashoutMultiplier}x`, 'success');
    };
    socket.on('crash:state', onState);
    socket.on('crash:cashout', onAutoCashout);
    return () => {
      socket.off('crash:state', onState);
      socket.off('crash:cashout', onAutoCashout);
    };
  }, [socket, refreshUser, loadPersonalHistory, placeBet, addToast]);

  // Real 60fps Canvas Flight Curve & Spribe Aviator Propeller Plane Animation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId;

    const drawAviatorPlane = (x, y, angle, timeMs) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      const trail = ctx.createLinearGradient(-46, 0, -10, 0);
      trail.addColorStop(0, 'rgba(255, 59, 92, 0)');
      trail.addColorStop(1, 'rgba(255, 59, 92, 0.55)');
      ctx.strokeStyle = trail;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-46, 2);
      ctx.lineTo(-14, 2);
      ctx.stroke();

      ctx.fillStyle = '#be123c';
      ctx.beginPath();
      ctx.moveTo(-22, 2);
      ctx.lineTo(-30, -3);
      ctx.lineTo(-27, 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.moveTo(-18, -1);
      ctx.lineTo(-27, -15);
      ctx.lineTo(-21, -15);
      ctx.lineTo(-11, -2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-21, -5);
      ctx.lineTo(-24, -12);
      ctx.lineTo(-21, -12);
      ctx.lineTo(-17, -5);
      ctx.closePath();
      ctx.fill();

      const bodyGrad = ctx.createLinearGradient(0, -10, 0, 10);
      bodyGrad.addColorStop(0, '#ff3b5c');
      bodyGrad.addColorStop(1, '#9f1239');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-20, 3);
      ctx.quadraticCurveTo(-4, -9, 18, -3);
      ctx.quadraticCurveTo(25, 0, 22, 5);
      ctx.quadraticCurveTo(4, 9, -20, 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(-2, -4);
      ctx.quadraticCurveTo(5, -10, 12, -3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.moveTo(-4, 2);
      ctx.lineTo(10, 1);
      ctx.lineTo(3, 12);
      ctx.lineTo(-9, 10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(22, 1, 2.5, 0, Math.PI * 2);
      ctx.fill();

      const propBlade = Math.sin(timeMs * 0.08) * 11;
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(24, 1 - propBlade);
      ctx.lineTo(24, 1 + propBlade);
      ctx.stroke();

      ctx.restore();
    };

    const render = (timeMs) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Rotating Spribe sunburst rays from bottom-left
      ctx.save();
      ctx.translate(0, h);
      const rot = timeMs * 0.00018;
      for (let i = 0; i < 16; i++) {
        const a = rot + (i * Math.PI * 2) / 16;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * w * 1.4, Math.sin(a) * w * 1.4);
        ctx.lineTo(Math.cos(a + 0.14) * w * 1.4, Math.sin(a + 0.14) * w * 1.4);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
        ctx.fill();
      }
      ctx.restore();

      // Axis ticks
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 40; x < w; x += 50) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 30; y < h; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      if (state.phase === 'betting') {
        const idleY = h - 34 + Math.sin(timeMs * 0.006) * 2;
        drawAviatorPlane(52, idleY, -0.06, timeMs);
        rafId = requestAnimationFrame(render);
        return;
      }

      const progress = Math.min(1, Math.log(Math.max(1, state.multiplier)) / Math.log(10));
      const bob = state.phase === 'flying' ? Math.sin(timeMs * 0.005) * 4 : 0;
      const endX = 36 + progress * (w - 110);
      const endY = h - 28 - Math.pow(progress, 0.85) * (h - 75) + bob;

      const grad = ctx.createLinearGradient(0, endY, 0, h);
      if (state.phase === 'crashed') {
        grad.addColorStop(0, 'rgba(244, 63, 94, 0.35)');
        grad.addColorStop(1, 'rgba(244, 63, 94, 0.02)');
      } else {
        grad.addColorStop(0, 'rgba(225, 29, 72, 0.48)');
        grad.addColorStop(1, 'rgba(225, 29, 72, 0.02)');
      }

      ctx.beginPath();
      ctx.moveTo(20, h - 20);
      ctx.quadraticCurveTo(endX * 0.55, h - 20, endX, endY);
      ctx.lineTo(endX, h - 20);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(20, h - 20);
      ctx.quadraticCurveTo(endX * 0.55, h - 20, endX, endY);
      ctx.strokeStyle = state.phase === 'crashed' ? '#f43f5e' : '#ff2e55';
      ctx.lineWidth = 4;
      ctx.stroke();

      drawAviatorPlane(endX, endY, state.phase === 'crashed' ? 0.32 : -0.24, timeMs);
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [state.phase, state.multiplier]);

  const topMultipliers = [...recent]
    .sort((a, b) => Number(b.result?.crashPoint || 0) - Number(a.result?.crashPoint || 0))
    .slice(0, 12);

  return (
    <div className="space-y-3">
      {/* Spribe Aviator Top Multiplier History Strip */}
      <div className="rounded-xl bg-[#14151b] border border-[#2c2d3a] p-2">
        <div className="flex items-center justify-between gap-2">
          <div className={`flex ${showAllRecent ? 'flex-wrap' : 'overflow-x-auto no-scrollbar'} gap-1.5 flex-1`}>
            {recent.map((r, i) => {
              const cp = Number(r.result?.crashPoint || 1);
              return (
                <span
                  key={i}
                  className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold shrink-0 ${multBadgeClass(cp)}`}
                >
                  {cp.toFixed(2)}x
                </span>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setShowAllRecent((s) => !s)}
            className="px-2 py-1 rounded-full bg-[#252632] text-slate-300 hover:text-white flex items-center gap-1 text-[11px] font-bold shrink-0"
            title="Round History"
          >
            <History className="w-3.5 h-3.5" />
            {showAllRecent ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Aviator Live Radar & Flight Canvas */}
      <div className="rounded-2xl border border-[#2c2d3a] relative overflow-hidden h-[240px] bg-[radial-gradient(circle_at_bottom_left,_#380d1a_0%,_#0e0f14_65%)]">
        <canvas ref={canvasRef} width={480} height={240} className="w-full h-full block" />

        <div className="absolute top-2.5 left-3 flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/40 border border-white/10 text-[10px] font-mono text-slate-300">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          Round {state.roundCode}
        </div>

        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          {state.phase === 'betting' && (
            <div className="text-center">
              <div className="text-xs font-extrabold uppercase tracking-widest text-[#ff3b5c] mb-1">
                Waiting for Next Round
              </div>
              <div className="text-3xl font-black text-white">{state.countdown}s</div>
              <div className="w-44 h-2 bg-slate-800 rounded-full mx-auto mt-2.5 overflow-hidden">
                <div
                  className="h-full bg-[#f95959] transition-all duration-100"
                  style={{ width: `${Math.min(100, (state.countdown / 8) * 100)}%` }}
                />
              </div>
            </div>
          )}
          {state.phase === 'flying' && (
            <div className="text-center">
              <div className="text-5xl font-black font-mono text-white drop-shadow-[0_0_24px_rgba(249,89,89,0.75)]">
                {state.multiplier.toFixed(2)}x
              </div>
            </div>
          )}
          {state.phase === 'crashed' && (
            <div className="text-center">
              <div className="text-sm font-black uppercase tracking-widest text-rose-400">FLEW AWAY!</div>
              <div className="text-5xl font-black font-mono text-rose-500 mt-1">
                {state.crashPoint?.toFixed(2)}x
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dual Bet Panels (Bet 1 & Bet 2) */}
      <div className="grid sm:grid-cols-2 gap-3">
        <BetPanel
          slot={1}
          phase={state.phase}
          multiplier={state.multiplier}
          bet={myBets[1]}
          config={panel1}
          setConfig={setPanel1}
          onPlaceBet={placeBet}
          onCancelBet={cancelBet}
          onCashOut={cashOut}
        />
        <BetPanel
          slot={2}
          phase={state.phase}
          multiplier={state.multiplier}
          bet={myBets[2]}
          config={panel2}
          setConfig={setPanel2}
          onPlaceBet={placeBet}
          onCancelBet={cancelBet}
          onCashOut={cashOut}
        />
      </div>

      {/* Live Bets / My Bets / Top Multipliers */}
      <div className="rounded-2xl bg-[#14151b] border border-[#2c2d3a] overflow-hidden">
        <div className="grid grid-cols-3 bg-[#1b1c24] p-1 gap-1">
          {[
            { id: 'all', label: `All Bets (${state.activePlayers?.length || 0})`, icon: Users },
            { id: 'my', label: 'My Bets', icon: User },
            { id: 'top', label: 'Top', icon: Trophy }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setListTab(t.id)}
              className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                listTab === t.id ? 'bg-[#2c2d3a] text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          ))}
        </div>

        <div className="max-h-56 overflow-y-auto divide-y divide-[#232430] text-xs">
          {listTab === 'all' && (
            (state.activePlayers || []).length === 0 ? (
              <div className="py-6 text-center text-slate-500">No bets in current round yet</div>
            ) : (
              state.activePlayers.map((p, idx) => (
                <div
                  key={`${p.userId}-${p.slot}-${idx}`}
                  className={`px-3.5 py-2 flex items-center justify-between ${
                    p.cashedOut ? 'bg-emerald-500/10' : ''
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-200">{p.username}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#252632] text-slate-400">#{p.slot}</span>
                  </div>
                  <div className="font-mono text-slate-300">₹{p.amount}</div>
                  <div className="font-mono font-bold">
                    {p.cashedOut ? (
                      <span className="text-emerald-400">{p.cashoutMultiplier}x (+₹{p.payout})</span>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </div>
                </div>
              ))
            )
          )}

          {listTab === 'my' && (
            historyRows.length === 0 ? (
              <div className="py-6 text-center text-slate-500">No personal Aviator bets yet</div>
            ) : (
              historyRows.slice(0, 20).map((b) => (
                <div key={b.id} className="px-3.5 py-2 flex items-center justify-between">
                  <div>
                    <div className="font-mono font-bold text-slate-200">{b.round_code}</div>
                    <div className="text-[11px] text-slate-400">Bet: ₹{b.bet_amount}</div>
                  </div>
                  <div className={`font-mono font-bold ${b.status === 'won' ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {b.status === 'won' ? `+₹${b.payout}` : `-₹${b.bet_amount}`}
                  </div>
                </div>
              ))
            )
          )}

          {listTab === 'top' && (
            topMultipliers.length === 0 ? (
              <div className="py-6 text-center text-slate-500">No round history yet</div>
            ) : (
              topMultipliers.map((r, idx) => {
                const cp = Number(r.result?.crashPoint || 1);
                return (
                  <div key={idx} className="px-3.5 py-2 flex items-center justify-between">
                    <span className="font-mono text-slate-400">{r.round_code}</span>
                    <span className={`px-2.5 py-0.5 rounded-full font-mono font-bold ${multBadgeClass(cp)}`}>
                      {cp.toFixed(2)}x
                    </span>
                  </div>
                );
              })
            )
          )}
        </div>
      </div>
    </div>
  );
}
