import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export default function RouletteGame() {
  const { addToast, refreshUser } = useAuth();
  const [chip, setChip] = useState(50);
  const [bets, setBets] = useState([]);
  const [spinning, setSpinning] = useState(false);
  const [lastResult, setLastResult] = useState(null);

  const addBet = (betType, betValue, label) => {
    setBets((prev) => {
      const idx = prev.findIndex((b) => b.betType === betType && b.betValue === betValue);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], amount: copy[idx].amount + chip };
        return copy;
      }
      return [...prev, { betType, betValue, label, amount: chip }];
    });
  };

  const totalStake = bets.reduce((s, b) => s + b.amount, 0);

  const spin = async () => {
    if (bets.length === 0 || spinning) return;
    setSpinning(true);
    try {
      const res = await apiFetch('/api/games/roulette/spin', {
        method: 'POST',
        body: JSON.stringify({ bets })
      });
      setLastResult(res);
      refreshUser();
      if (res.totalPayout > 0) {
        addToast('Roulette Win!', `Number ${res.number} (${res.color.toUpperCase()}) — Won +${res.totalPayout} coins!`, 'success');
      } else {
        addToast('Roulette Result', `Number ${res.number} (${res.color.toUpperCase()})`, 'info');
      }
    } catch (err) {
      addToast('Error', err.message, 'warning');
    } finally {
      setSpinning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-2xl p-5 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">Chip Size:</span>
          {[10, 50, 100, 500, 1000].map((v) => (
            <button
              key={v}
              onClick={() => setChip(v)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
                chip === v ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {v}
            </button>
          ))}
        </div>

        {lastResult && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Last Ball:</span>
            <span
              className={`px-3.5 py-1 rounded-full font-mono font-black text-white ${
                lastResult.color === 'green' ? 'bg-emerald-600' : lastResult.color === 'red' ? 'bg-rose-600' : 'bg-slate-700'
              }`}
            >
              {lastResult.number}
            </span>
          </div>
        )}
      </div>

      {/* Board */}
      <div className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3">
        <div className="grid grid-cols-6 sm:grid-cols-13 gap-1.5">
          <button
            onClick={() => addBet('number', 0, '#0')}
            className="sm:row-span-3 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black"
          >
            0
          </button>
          {Array.from({ length: 36 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              onClick={() => addBet('number', n, `#${n}`)}
              className={`py-2.5 rounded-lg font-bold text-sm text-white hover:brightness-125 transition ${
                REDS.has(n) ? 'bg-rose-600' : 'bg-slate-800'
              }`}
            >
              {n}
            </button>
          ))}
        </div>

        {/* Outside Bets */}
        <div className="grid grid-cols-3 gap-2 pt-2">
          <button onClick={() => addBet('dozen', '1st', '1st 12')} className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">1st 12 (3x)</button>
          <button onClick={() => addBet('dozen', '2nd', '2nd 12')} className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">2nd 12 (3x)</button>
          <button onClick={() => addBet('dozen', '3rd', '3rd 12')} className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">3rd 12 (3x)</button>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          <button onClick={() => addBet('range', 'low', '1-18')} className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">1 - 18</button>
          <button onClick={() => addBet('parity', 'even', 'EVEN')} className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">EVEN</button>
          <button onClick={() => addBet('color', 'red', 'RED')} className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white">RED</button>
          <button onClick={() => addBet('color', 'black', 'BLACK')} className="py-2.5 rounded-xl bg-slate-900 border border-slate-700 hover:bg-slate-800 text-xs font-bold text-white">BLACK</button>
          <button onClick={() => addBet('parity', 'odd', 'ODD')} className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">ODD</button>
          <button onClick={() => addBet('range', 'high', '19-36')} className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">19 - 36</button>
        </div>
      </div>

      {/* Selected Bets & Spin */}
      <div className="glass-panel rounded-2xl p-5 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {bets.length === 0 ? (
            <span className="text-xs text-slate-400">Click numbers or outside bets above to place chips</span>
          ) : (
            bets.map((b, i) => (
              <span key={i} className="px-2.5 py-1 rounded-lg bg-slate-900 border border-amber-500/40 text-xs text-amber-300">
                {b.label}: <b>{b.amount}</b>
              </span>
            ))
          )}
        </div>
        <div className="flex items-center gap-2">
          {bets.length > 0 && (
            <button onClick={() => setBets([])} className="p-2.5 rounded-xl bg-slate-800 text-slate-300 hover:text-rose-400">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            disabled={bets.length === 0 || spinning}
            onClick={spin}
            className="px-6 py-2.5 rounded-xl gold-gradient text-slate-950 font-black disabled:opacity-40"
          >
            {spinning ? 'Spinning...' : `SPIN (${totalStake} Coins)`}
          </button>
        </div>
      </div>
    </div>
  );
}
