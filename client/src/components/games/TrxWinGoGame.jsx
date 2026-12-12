import React, { useEffect, useState } from 'react';
import { ChevronLeft, Headset, RefreshCw, Shield } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

export default function TrxWinGoGame({ onBack, onOpenWallet }) {
  const { user, addToast, refreshUser } = useAuth();
  const [amount, setAmount] = useState(10);
  const [recent, setRecent] = useState([]);
  const [playing, setPlaying] = useState(false);

  const loadRecent = () => {
    apiFetch('/api/games/rounds/trx_wingo').then((d) => setRecent(d.rounds || [])).catch(console.error);
  };

  useEffect(() => {
    loadRecent();
  }, []);

  const placeBet = async (betType, value, label) => {
    if (playing) return;
    setPlaying(true);
    try {
      const res = await apiFetch('/api/games/trx/play', {
        method: 'POST',
        body: JSON.stringify({ betType, value, amount: Number(amount) })
      });
      refreshUser();
      loadRecent();
      if (res.payout > 0) {
        addToast('TRX Win Go Win!', `Number ${res.number} (${label}) — Won +₹${res.payout}!`, 'success');
      } else {
        addToast('TRX Result', `Number ${res.number} (Hash: **${res.hash.slice(-4)})`, 'info');
      }
    } catch (err) {
      addToast('Error', err.message, 'warning');
    } finally {
      setPlaying(false);
    }
  };

  return (
    <div className="app-shell pb-10 bg-[#f7f8ff]">
      <div className="coral-gradient-v text-white px-4 pt-3 pb-14">
        <div className="flex items-center justify-between">
          <button onClick={onBack}><ChevronLeft className="w-6 h-6" /></button>
          <div className="font-bold text-base">TRX Win Go</div>
          <Headset className="w-5 h-5" />
        </div>
      </div>

      <div className="px-4 -mt-10 space-y-3">
        <div className="card-91 p-4 text-center">
          <div className="flex items-center justify-center gap-2 text-xl font-black text-[#1e2637]">
            <span>₹{Number(user?.coins || 0).toFixed(2)}</span>
            <button onClick={refreshUser}><RefreshCw className="w-4 h-4 text-[#768096]" /></button>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-3">
            <button onClick={() => onOpenWallet('withdraw')} className="py-2 rounded-full bg-[#fb5b5b] text-white font-bold text-xs">Withdraw</button>
            <button onClick={() => onOpenWallet('deposit')} className="py-2 rounded-full bg-[#18b660] text-white font-bold text-xs">Deposit</button>
          </div>
        </div>

        <div className="coral-gradient rounded-2xl p-4 text-white flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/20 text-[11px] font-bold">
              <Shield className="w-3.5 h-3.5" /> Public Chain Query
            </div>
            <div className="text-xs mt-2 opacity-90">TRON Block Hash Verified Draw</div>
          </div>
          <div className="text-right font-mono">
            <div className="text-xs opacity-80">Latest Block</div>
            <div className="font-black text-lg">{recent[0]?.result?.blockHeight || 67812490}</div>
          </div>
        </div>

        <div className="card-91 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#1e2637]">Stake (₹)</span>
            <div className="flex gap-1.5">
              {[10, 50, 100, 500].map((v) => (
                <button key={v} onClick={() => setAmount(v)} className={`px-2.5 py-1 rounded font-bold ${amount === v ? 'bg-[#f95959] text-white' : 'bg-[#f7f8ff] text-[#1e2637]'}`}>
                  ₹{v}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <button disabled={playing} onClick={() => placeBet('color', 'green', 'Green')} className="py-2.5 rounded-xl bg-[#18b660] text-white font-bold text-sm">Green</button>
            <button disabled={playing} onClick={() => placeBet('color', 'violet', 'Violet')} className="py-2.5 rounded-xl bg-[#b658fe] text-white font-bold text-sm">Violet</button>
            <button disabled={playing} onClick={() => placeBet('color', 'red', 'Red')} className="py-2.5 rounded-xl bg-[#fb5b5b] text-white font-bold text-sm">Red</button>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <button
                key={n}
                disabled={playing}
                onClick={() => placeBet('number', n, `#${n}`)}
                className={`py-2 rounded-full font-black text-white shadow ${n % 2 === 1 ? 'bg-[#18b660]' : 'bg-[#fb5b5b]'}`}
              >
                {n}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 rounded-full overflow-hidden">
            <button disabled={playing} onClick={() => placeBet('size', 'big', 'Big')} className="py-2.5 bg-[#ffa82e] text-white font-bold text-sm">Big</button>
            <button disabled={playing} onClick={() => placeBet('size', 'small', 'Small')} className="py-2.5 bg-[#6da7f4] text-white font-bold text-sm">Small</button>
          </div>
        </div>

        {/* Hash History Table */}
        <div className="card-91 overflow-hidden">
          <table className="w-full text-xs text-center">
            <thead className="bg-[#f95959] text-white">
              <tr>
                <th className="py-2">Period</th>
                <th className="py-2">Block</th>
                <th className="py-2">Hash</th>
                <th className="py-2">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recent.map((r, i) => (
                <tr key={i} className="bg-white">
                  <td className="py-2 font-mono text-[#1e2637]">{r.round_code}</td>
                  <td className="py-2 font-mono text-[#768096]">{r.result.blockHeight}</td>
                  <td className="py-2 font-mono text-[#768096]">**{String(r.result.hash || '').slice(-4)}</td>
                  <td className="py-2 font-black text-[#18b660]">
                    {r.result.number} ({r.result.number >= 5 ? 'B' : 'S'})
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
