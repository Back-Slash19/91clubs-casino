import React, { useState } from 'react';
import { Dices } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

export default function DiceGame() {
  const { addToast, refreshUser } = useAuth();
  const [amount, setAmount] = useState(100);
  const [target, setTarget] = useState(50);
  const [direction, setDirection] = useState('over');
  const [lastResult, setLastResult] = useState(null);
  const [rolling, setRolling] = useState(false);

  const winChance = direction === 'over' ? 100 - target : target;
  const estMultiplier = (97 / Math.max(1, winChance)).toFixed(2);

  const rollDice = async () => {
    setRolling(true);
    try {
      const res = await apiFetch('/api/games/dice/play', {
        method: 'POST',
        body: JSON.stringify({ amount: Number(amount), target: Number(target), direction })
      });
      setLastResult(res);
      refreshUser();
      if (res.won) {
        addToast('Dice Win!', `Rolled ${res.roll} — Won +${res.payout} coins!`, 'success');
      } else {
        addToast('Dice Lost', `Rolled ${res.roll}`, 'warning');
      }
    } catch (err) {
      addToast('Error', err.message, 'warning');
    } finally {
      setRolling(false);
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-6">
      <div className="flex flex-col items-center justify-center py-6 bg-slate-900/80 rounded-2xl border border-slate-800">
        <Dices className="w-10 h-10 text-amber-400 mb-2" />
        <div
          className={`text-5xl font-black font-mono ${
            lastResult === null ? 'text-slate-400' : lastResult.won ? 'text-emerald-400' : 'text-rose-400'
          }`}
        >
          {lastResult ? lastResult.roll.toFixed(2) : '00.00'}
        </div>
        <div className="text-xs text-slate-400 mt-1">
          {lastResult ? (lastResult.won ? `WON +${lastResult.payout} Coins` : 'LOST') : 'Roll 0.00 - 99.99'}
        </div>
      </div>

      <div>
        <div className="flex justify-between text-xs text-slate-400 mb-2">
          <span>0</span>
          <span className="text-amber-400 font-bold">
            Roll {direction.toUpperCase()} {target} ({winChance}% Chance • ~{estMultiplier}x)
          </span>
          <span>100</span>
        </div>

        {/* Visual Win/Lose Zone & Animated Roll Marker */}
        <div className="relative h-4 rounded-full overflow-hidden bg-slate-800 mb-2">
          <div
            className={`absolute top-0 bottom-0 ${direction === 'under' ? 'left-0 bg-emerald-500/70' : 'right-0 bg-emerald-500/70'}`}
            style={{ width: `${direction === 'under' ? target : 100 - target}%` }}
          />
          {lastResult && (
            <div
              className={`absolute top-0 bottom-0 w-1.5 transition-all duration-500 ${lastResult.won ? 'bg-white shadow-[0_0_8px_#10b981]' : 'bg-rose-400'}`}
              style={{ left: `calc(${lastResult.roll}% - 3px)` }}
            />
          )}
        </div>

        <input
          type="range"
          min={2}
          max={98}
          value={target}
          onChange={(e) => setTarget(Number(e.target.value))}
          className="w-full accent-amber-500"
        />
      </div>

      <div className="grid sm:grid-cols-3 gap-4 items-end">
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Bet Amount</label>
          <input
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setDirection('under')}
            className={`py-2.5 rounded-xl font-bold text-sm border transition ${
              direction === 'under' ? 'bg-amber-500 text-slate-950 border-amber-500' : 'bg-slate-900 text-slate-300 border-slate-700'
            }`}
          >
            Roll Under
          </button>
          <button
            onClick={() => setDirection('over')}
            className={`py-2.5 rounded-xl font-bold text-sm border transition ${
              direction === 'over' ? 'bg-amber-500 text-slate-950 border-amber-500' : 'bg-slate-900 text-slate-300 border-slate-700'
            }`}
          >
            Roll Over
          </button>
        </div>
        <button
          onClick={rollDice}
          disabled={rolling}
          className="py-2.5 rounded-xl gold-gradient text-slate-950 font-black hover:brightness-110 transition"
        >
          {rolling ? 'Rolling...' : 'ROLL DICE'}
        </button>
      </div>
    </div>
  );
}
