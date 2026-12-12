import React, { useEffect, useState } from 'react';
import { Timer, Sparkles } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

export default function ColorPredictionGame() {
  const { socket, addToast, refreshUser } = useAuth();
  const [roundCode, setRoundCode] = useState('---');
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [amount, setAmount] = useState(100);
  const [myBets, setMyBets] = useState([]);
  const [recent, setRecent] = useState([]);
  const [placing, setPlacing] = useState(false);

  const loadState = async () => {
    try {
      const data = await apiFetch('/api/games/color/state');
      setRoundCode(data.roundCode);
      setSecondsLeft(data.secondsLeft);
      setMyBets(data.myBets || []);
      setRecent(data.recent || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadState();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onTick = (d) => {
      setRoundCode(d.roundCode);
      setSecondsLeft(d.secondsLeft);
    };
    const onResult = (d) => {
      setRecent((prev) => [{ round_code: d.roundCode, result: { number: d.number, colors: d.colors } }, ...prev].slice(0, 15));
      setMyBets([]);
    };
    const onSettled = (d) => {
      refreshUser();
      if (d.status === 'won') {
        addToast('Color Prediction Win!', `Round ${d.roundCode}: You won +${d.payout} coins!`, 'success');
      } else {
        addToast('Round Settled', `Round ${d.roundCode}: Number ${d.result.number} (${d.result.colors.join('+')})`, 'info');
      }
    };

    socket.on('color:tick', onTick);
    socket.on('color:result', onResult);
    socket.on('color:settled', onSettled);
    return () => {
      socket.off('color:tick', onTick);
      socket.off('color:result', onResult);
      socket.off('color:settled', onSettled);
    };
  }, [socket, addToast, refreshUser]);

  const placeBet = async (betType, value) => {
    setPlacing(true);
    try {
      const res = await apiFetch('/api/games/color/bet', {
        method: 'POST',
        body: JSON.stringify({ betType, value, amount: Number(amount) })
      });
      setMyBets((prev) => [...prev, res.bet]);
      refreshUser();
      addToast('Bet Placed', `${amount} coins on ${String(value).toUpperCase()}`, 'success');
    } catch (err) {
      addToast('Bet Failed', err.message, 'warning');
    } finally {
      setPlacing(false);
    }
  };

  const locked = secondsLeft <= 3;

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-2xl p-6 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-wider text-slate-400">Active Period</div>
          <div className="text-2xl font-mono font-bold text-white">{roundCode}</div>
        </div>
        <div className="flex items-center gap-3">
          <Timer className={`w-6 h-6 ${locked ? 'text-rose-400 animate-pulse' : 'text-amber-400'}`} />
          <div className="text-right">
            <div className="text-xs text-slate-400">{locked ? 'Betting Locked' : 'Time Remaining'}</div>
            <div className={`text-3xl font-mono font-black ${locked ? 'text-rose-400' : 'text-amber-400'}`}>
              00:{String(Math.max(0, secondsLeft)).padStart(2, '0')}
            </div>
          </div>
        </div>
      </div>

      {/* Bet Amount */}
      <div className="glass-panel rounded-2xl p-5 border border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <span className="text-sm font-medium text-slate-300">Bet Amount (Coins)</span>
          <div className="flex gap-2">
            {[50, 100, 500, 1000, 5000].map((v) => (
              <button
                key={v}
                onClick={() => setAmount(v)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                  amount === v ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
        <input
          type="number"
          min={1}
          value={amount}
          onChange={(e) => setAmount(Number(e.target.value))}
          className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono"
        />

        {/* Colors */}
        <div className="grid grid-cols-3 gap-3 mt-5">
          <button
            disabled={locked || placing}
            onClick={() => placeBet('color', 'green')}
            className="py-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 font-bold text-white shadow-lg shadow-emerald-600/20 transition"
          >
            GREEN (2x)
          </button>
          <button
            disabled={locked || placing}
            onClick={() => placeBet('color', 'violet')}
            className="py-4 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 font-bold text-white shadow-lg shadow-violet-600/20 transition"
          >
            VIOLET (4.5x)
          </button>
          <button
            disabled={locked || placing}
            onClick={() => placeBet('color', 'red')}
            className="py-4 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 font-bold text-white shadow-lg shadow-rose-600/20 transition"
          >
            RED (2x)
          </button>
        </div>

        {/* Numbers 0-9 */}
        <div className="mt-5">
          <div className="text-xs text-slate-400 mb-2">Exact Number (9x Payout)</div>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
              const bg =
                n === 0
                  ? 'from-rose-600 to-violet-600'
                  : n === 5
                  ? 'from-emerald-600 to-violet-600'
                  : n % 2 === 1
                  ? 'from-emerald-600 to-emerald-700'
                  : 'from-rose-600 to-rose-700';
              return (
                <button
                  key={n}
                  disabled={locked || placing}
                  onClick={() => placeBet('number', n)}
                  className={`py-3 rounded-xl bg-gradient-to-br ${bg} text-white font-black text-lg hover:brightness-110 disabled:opacity-40 transition`}
                >
                  {n}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Active Round Bets */}
      {myBets.length > 0 && (
        <div className="glass-panel rounded-2xl p-4 border border-amber-500/30">
          <div className="text-xs font-semibold text-amber-400 mb-2 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" /> Your Active Bets ({roundCode})
          </div>
          <div className="flex flex-wrap gap-2">
            {myBets.map((b, i) => (
              <span key={i} className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white">
                {b.betType === 'number' ? `#${b.value}` : String(b.value).toUpperCase()} — <b>{b.amount}</b> coins
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Recent Results */}
      <div className="glass-panel rounded-2xl p-5 border border-slate-800">
        <div className="text-sm font-semibold text-white mb-3">Recent Rounds</div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2">Period</th>
                <th className="py-2">Number</th>
                <th className="py-2">Color</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {recent.map((r, i) => (
                <tr key={i}>
                  <td className="py-2.5 font-mono text-slate-300">{r.round_code}</td>
                  <td className="py-2.5 font-bold text-white">{r.result.number}</td>
                  <td className="py-2.5">
                    <div className="flex gap-1.5">
                      {r.result.colors.map((c) => (
                        <span
                          key={c}
                          className={`w-3.5 h-3.5 rounded-full ${
                            c === 'green' ? 'bg-emerald-500' : c === 'red' ? 'bg-rose-500' : 'bg-violet-500'
                          }`}
                          title={c}
                        />
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
