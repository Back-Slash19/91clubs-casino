import React, { useEffect, useRef, useState } from 'react';
import { Rocket } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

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
  const [myBet, setMyBet] = useState(null);
  const [amount, setAmount] = useState(100);
  const [recent, setRecent] = useState([]);
  const canvasRef = useRef(null);

  useEffect(() => {
    apiFetch('/api/games/crash/state').then((d) => {
      setState((prev) => ({ ...prev, ...d }));
      setMyBet(d.myBet);
      setRecent(d.recent || []);
    }).catch(console.error);
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onState = (d) => {
      setState((prev) => {
        if (prev.phase !== 'crashed' && d.phase === 'crashed') {
          setRecent((r) => [{ round_code: d.roundCode, result: { crashPoint: d.crashPoint } }, ...r].slice(0, 15));
          refreshUser();
        }
        if (prev.roundCode !== d.roundCode) {
          setMyBet(null);
        }
        return d;
      });
    };
    socket.on('crash:state', onState);
    return () => socket.off('crash:state', onState);
  }, [socket, refreshUser]);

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

      // Subtle engine glow / speed trail
      const trail = ctx.createLinearGradient(-46, 0, -10, 0);
      trail.addColorStop(0, 'rgba(255, 59, 92, 0)');
      trail.addColorStop(1, 'rgba(255, 59, 92, 0.55)');
      ctx.strokeStyle = trail;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-46, 2);
      ctx.lineTo(-14, 2);
      ctx.stroke();

      // Rear horizontal stabilizer
      ctx.fillStyle = '#be123c';
      ctx.beginPath();
      ctx.moveTo(-22, 2);
      ctx.lineTo(-30, -3);
      ctx.lineTo(-27, 4);
      ctx.closePath();
      ctx.fill();

      // Vertical tail fin (crimson red)
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.moveTo(-18, -1);
      ctx.lineTo(-27, -15);
      ctx.lineTo(-21, -15);
      ctx.lineTo(-11, -2);
      ctx.closePath();
      ctx.fill();

      // White tail stripe
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-21, -5);
      ctx.lineTo(-24, -12);
      ctx.lineTo(-21, -12);
      ctx.lineTo(-17, -5);
      ctx.closePath();
      ctx.fill();

      // Main fuselage (sleek crimson-red Aviator body)
      const bodyGrad = ctx.createLinearGradient(0, -10, 0, 10);
      bodyGrad.addColorStop(0, '#ff3b5c');
      bodyGrad.addColorStop(0.55, '#e11d48');
      bodyGrad.addColorStop(1, '#881337');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(24, 1);
      ctx.quadraticCurveTo(22, -7, 4, -8);
      ctx.lineTo(-18, -3);
      ctx.quadraticCurveTo(-24, 1, -18, 5);
      ctx.lineTo(12, 7);
      ctx.quadraticCurveTo(23, 6, 24, 1);
      ctx.closePath();
      ctx.fill();

      // Cockpit canopy (glossy white / ice blue)
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(11, -4);
      ctx.quadraticCurveTo(4, -11, -5, -5);
      ctx.lineTo(11, -4);
      ctx.closePath();
      ctx.fill();

      // Swept-back main wing
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.moveTo(6, 2);
      ctx.lineTo(-10, 14);
      ctx.lineTo(-15, 12);
      ctx.lineTo(-3, 1);
      ctx.closePath();
      ctx.fill();

      // Nose spinner cone
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(24, 1, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Spinning propeller blur + blades
      const bladeLen = 13 * Math.cos(timeMs * 0.045);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(26, 1 - bladeLen);
      ctx.lineTo(26, 1 + bladeLen);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(26, 1, 2.2, 13, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    };

    const render = (timeMs) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Rotating Aviator sunbeam rays from bottom-left
      ctx.save();
      ctx.translate(20, h - 20);
      ctx.rotate((timeMs * 0.00015) % (Math.PI * 2));
      for (let i = 0; i < 12; i++) {
        ctx.rotate((Math.PI * 2) / 12);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w * 1.4, -40);
        ctx.lineTo(w * 1.4, 40);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Subtle radar grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 40; x < w; x += 50) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 30; y < h; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      if (state.phase === 'betting') {
        // Plane idling on bottom-left runway
        const idleY = h - 34 + Math.sin(timeMs * 0.006) * 2;
        drawAviatorPlane(52, idleY, -0.06, timeMs);
        rafId = requestAnimationFrame(render);
        return;
      }

      const progress = Math.min(1, Math.log(Math.max(1, state.multiplier)) / Math.log(10));
      const bob = state.phase === 'flying' ? Math.sin(timeMs * 0.005) * 4 : 0;
      const endX = 36 + progress * (w - 110);
      const endY = h - 28 - Math.pow(progress, 0.85) * (h - 75) + bob;

      // Gradient fill under curve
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

      // Glowing flight path line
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

  const placeBet = async () => {
    try {
      const res = await apiFetch('/api/games/crash/bet', {
        method: 'POST',
        body: JSON.stringify({ amount: Number(amount) })
      });
      setMyBet(res.bet);
      refreshUser();
      addToast('Bet Locked', `Placed ₹${amount} on Aviator`, 'info');
    } catch (err) {
      addToast('Error', err.message, 'warning');
    }
  };

  const cashOut = async () => {
    try {
      const res = await apiFetch('/api/games/crash/cashout', { method: 'POST' });
      setMyBet(res.bet);
      refreshUser();
      addToast('Cashed Out!', `Won +₹${res.bet.payout} at ${res.bet.cashoutMultiplier}x!`, 'success');
    } catch (err) {
      addToast('Cashout Failed', err.message, 'warning');
    }
  };

  return (
    <div className="space-y-4">
      {/* Recent Crash Multipliers */}
      <div className="flex flex-wrap gap-1.5">
        {recent.map((r, i) => {
          const cp = r.result.crashPoint;
          return (
            <span
              key={i}
              className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold ${
                cp >= 2 ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
              }`}
            >
              {cp}x
            </span>
          );
        })}
      </div>

      {/* Aviator Live Radar & Flight Canvas */}
      <div className="rounded-2xl border border-slate-800 relative overflow-hidden h-[260px] bg-[radial-gradient(circle_at_bottom_left,_#2c1018_0%,_#0b1120_65%)]">
        <canvas ref={canvasRef} width={480} height={260} className="w-full h-full block" />

        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <div className="text-[11px] font-mono text-slate-400 mb-1">Round {state.roundCode}</div>
          {state.phase === 'betting' && (
            <div className="text-center">
              <div className="text-xs font-bold uppercase tracking-widest text-[#ff3b5c] mb-1">Aviator</div>
              <div className="text-2xl font-black text-white">Taking off in {state.countdown}s</div>
              <div className="w-44 h-1.5 bg-slate-800 rounded-full mx-auto mt-2 overflow-hidden">
                <div
                  className="h-full bg-[#f95959] transition-all duration-100"
                  style={{ width: `${Math.min(100, (state.countdown / 8) * 100)}%` }}
                />
              </div>
            </div>
          )}
          {state.phase === 'flying' && (
            <div className="text-center">
              <div className="text-5xl font-black font-mono text-white drop-shadow-[0_0_20px_rgba(249,89,89,0.7)]">
                {state.multiplier.toFixed(2)}x
              </div>
              <div className="text-[11px] uppercase tracking-widest text-emerald-400 font-bold mt-1">
                Flying • Cash out anytime!
              </div>
            </div>
          )}
          {state.phase === 'crashed' && (
            <div className="text-center">
              <div className="text-sm font-bold uppercase tracking-widest text-rose-400">FLEW AWAY!</div>
              <div className="text-5xl font-black font-mono text-rose-500 mt-1">
                {state.crashPoint?.toFixed(2)}x
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="glass-panel rounded-2xl p-4 border border-slate-800 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[160px]">
          <label className="block text-xs text-slate-400 mb-1">Bet Amount (₹)</label>
          <input
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            disabled={state.phase !== 'betting' || Boolean(myBet)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono"
          />
        </div>

        {state.phase === 'flying' && myBet && !myBet.cashedOut ? (
          <button
            onClick={cashOut}
            className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-base shadow-lg shadow-emerald-500/25 transition"
          >
            CASH OUT (₹{(myBet.amount * state.multiplier).toFixed(0)})
          </button>
        ) : (
          <button
            disabled={state.phase !== 'betting' || Boolean(myBet)}
            onClick={placeBet}
            className="px-6 py-2.5 rounded-xl coral-gradient text-white font-black text-base disabled:opacity-40 transition"
          >
            {myBet ? (myBet.cashedOut ? `Cashed ${myBet.cashoutMultiplier}x` : 'Bet Placed') : 'BET'}
          </button>
        )}
      </div>
    </div>
  );
}
