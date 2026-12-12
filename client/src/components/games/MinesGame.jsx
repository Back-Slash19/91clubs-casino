import React, { useEffect, useState } from 'react';
import { Bomb, Gem } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

export default function MinesGame() {
  const { addToast, refreshUser } = useAuth();
  const [amount, setAmount] = useState(100);
  const [minesCount, setMinesCount] = useState(3);
  const [session, setSession] = useState(null);
  const [explodedTile, setExplodedTile] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiFetch('/api/games/mines/state').then((d) => setSession(d.session)).catch(console.error);
  }, []);

  const startGame = async () => {
    setLoading(true);
    setExplodedTile(null);
    try {
      const res = await apiFetch('/api/games/mines/start', {
        method: 'POST',
        body: JSON.stringify({ amount: Number(amount), minesCount: Number(minesCount) })
      });
      setSession(res.session);
      refreshUser();
    } catch (err) {
      addToast('Error', err.message, 'warning');
    } finally {
      setLoading(false);
    }
  };

  const revealTile = async (idx) => {
    if (!session || loading || session.revealed.includes(idx)) return;
    setLoading(true);
    try {
      const res = await apiFetch('/api/games/mines/reveal', {
        method: 'POST',
        body: JSON.stringify({ tileIndex: idx })
      });
      if (res.status === 'exploded') {
        setExplodedTile(idx);
        setSession(null);
        addToast('BOOM!', 'You hit a mine! Better luck next round.', 'warning');
      } else if (res.status === 'won') {
        setSession(null);
        refreshUser();
        addToast('Board Cleared!', `Won +${res.payout} coins (${res.multiplier}x)!`, 'success');
      } else {
        setSession(res.session);
      }
    } catch (err) {
      addToast('Error', err.message, 'warning');
    } finally {
      setLoading(false);
    }
  };

  const cashOut = async () => {
    if (!session || session.revealed.length === 0) return;
    setLoading(true);
    try {
      const res = await apiFetch('/api/games/mines/cashout', { method: 'POST' });
      setSession(null);
      refreshUser();
      addToast('Cashed Out!', `Won +${res.payout} coins (${res.multiplier}x)!`, 'success');
    } catch (err) {
      addToast('Error', err.message, 'warning');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-4">
        <h3 className="font-bold text-white">Mines Setup</h3>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Bet Amount (Coins)</label>
          <input
            type="number"
            min={1}
            disabled={Boolean(session)}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Mines (1 - 24)</label>
          <select
            disabled={Boolean(session)}
            value={minesCount}
            onChange={(e) => setMinesCount(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white"
          >
            {[1, 3, 5, 8, 12, 16, 20].map((m) => (
              <option key={m} value={m}>{m} Mines</option>
            ))}
          </select>
        </div>

        {session ? (
          <div className="space-y-3 pt-2">
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex justify-between text-sm">
              <span className="text-slate-400">Current Multiplier</span>
              <span className="font-mono font-bold text-emerald-400">{session.multiplier}x</span>
            </div>
            <button
              onClick={cashOut}
              disabled={session.revealed.length === 0 || loading}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black disabled:opacity-40 transition"
            >
              Cash Out ({(session.amount * session.multiplier).toFixed(0)} Coins)
            </button>
          </div>
        ) : (
          <button
            onClick={startGame}
            disabled={loading}
            className="w-full py-3 rounded-xl gold-gradient text-slate-950 font-black hover:brightness-110 transition"
          >
            Start Game
          </button>
        )}
      </div>

      <div className="lg:col-span-2 glass-panel rounded-2xl p-6 border border-slate-800 flex items-center justify-center">
        <div className="grid grid-cols-5 gap-2.5 w-full max-w-md">
          {Array.from({ length: 25 }, (_, i) => {
            const isSafe = session?.revealed.includes(i);
            const isBoom = explodedTile === i;
            return (
              <button
                key={i}
                disabled={!session || isSafe || loading}
                onClick={() => revealTile(i)}
                className={`aspect-square rounded-xl border flex items-center justify-center transition-all ${
                  isBoom
                    ? 'bg-rose-600/30 border-rose-500 text-rose-400 scale-95'
                    : isSafe
                    ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-400'
                    : session
                    ? 'bg-slate-800/90 border-slate-700 hover:border-amber-500/60 hover:bg-slate-800 cursor-pointer'
                    : 'bg-slate-900/60 border-slate-800/70 opacity-60'
                }`}
              >
                {isBoom ? <Bomb className="w-7 h-7" /> : isSafe ? <Gem className="w-7 h-7" /> : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
