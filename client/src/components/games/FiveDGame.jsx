import React, { useState } from 'react';
import { ChevronLeft, Headset, RefreshCw } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

export default function FiveDGame({ onBack, onOpenWallet }) {
  const { user, addToast, refreshUser } = useAuth();
  const [pos, setPos] = useState('A');
  const [digits, setDigits] = useState([3, 7, 1, 9, 4]);
  const [amount, setAmount] = useState(10);
  const [bets, setBets] = useState([]);
  const [playing, setPlaying] = useState(false);

  const toggleBet = (betType, value, label) => {
    setBets((prev) => {
      const exists = prev.find((b) => b.pos === pos && b.betType === betType && b.value === value);
      if (exists) return prev.filter((b) => !(b.pos === pos && b.betType === betType && b.value === value));
      return [...prev, { pos, betType, value, label, amount }];
    });
  };

  const play = async () => {
    if (bets.length === 0 || playing) return;
    setPlaying(true);
    const spinTimer = setInterval(() => {
      setDigits(Array.from({ length: 5 }, () => Math.floor(Math.random() * 10)));
    }, 70);
    try {
      const res = await apiFetch('/api/games/5d/play', {
        method: 'POST',
        body: JSON.stringify({ bets: bets.map((b) => ({ ...b, amount })) })
      });
      await new Promise((r) => setTimeout(r, 750));
      clearInterval(spinTimer);
      setDigits(res.digits);
      refreshUser();
      if (res.totalPayout > 0) {
        addToast('5D Win!', `Result [${res.digits.join(' ')}] Sum ${res.sum} — Won +₹${res.totalPayout}!`, 'success');
      } else {
        addToast('5D Result', `Result [${res.digits.join(' ')}] Sum ${res.sum}`, 'info');
      }
      setBets([]);
    } catch (err) {
      clearInterval(spinTimer);
      addToast('Error', err.message, 'warning');
    } finally {
      setPlaying(false);
    }
  };

  const sum = digits.reduce((a, b) => a + b, 0);

  return (
    <div className="app-shell pb-10 bg-[#f7f8ff]">
      <div className="coral-gradient-v text-white px-4 pt-3 pb-14">
        <div className="flex items-center justify-between">
          <button onClick={onBack}><ChevronLeft className="w-6 h-6" /></button>
          <div className="font-bold text-base">5D Lotre</div>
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

        {/* 5-Reel Green Display */}
        <div className="card-91 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#768096]">Lottery results</span>
            <div className="flex items-center gap-1.5">
              {digits.map((d, i) => (
                <span key={i} className="w-7 h-7 rounded-full bg-[#f7f8ff] border border-slate-200 flex items-center justify-center font-bold text-[#1e2637]">
                  {d}
                </span>
              ))}
              <span className="text-[#768096]">=</span>
              <span className="w-7 h-7 rounded-full bg-[#fb5b5b] text-white flex items-center justify-center font-bold">{sum}</span>
            </div>
          </div>

          <div className="bg-[#0b5d3b] p-3 rounded-2xl border-4 border-[#18b660] grid grid-cols-5 gap-2">
            {digits.map((d, i) => (
              <div
                key={i}
                className={`bg-[#18b660] rounded-xl py-4 text-center text-white font-black text-2xl shadow-inner transition-transform ${
                  playing ? 'animate-pulse scale-95' : 'scale-100'
                }`}
              >
                {d}
              </div>
            ))}
          </div>
        </div>

        {/* A B C D E SUM Tabs */}
        <div className="card-91 p-4 space-y-3">
          <div className="flex gap-2 border-b border-slate-100 pb-2">
            {['A', 'B', 'C', 'D', 'E', 'SUM'].map((p) => (
              <button
                key={p}
                onClick={() => setPos(p)}
                className={`px-3.5 py-1.5 rounded-t-xl text-xs font-bold ${pos === p ? 'bg-[#f95959] text-white' : 'bg-[#f7f8ff] text-[#768096]'}`}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-2 text-xs font-bold">
            {[
              { t: 'size', v: 'big', l: 'Big 1.98' },
              { t: 'size', v: 'small', l: 'Small 1.98' },
              { t: 'parity', v: 'odd', l: 'Odd 1.98' },
              { t: 'parity', v: 'even', l: 'Even 1.98' }
            ].map((o) => {
              const active = bets.some((b) => b.pos === pos && b.betType === o.t && b.value === o.v);
              return (
                <button
                  key={o.v}
                  onClick={() => toggleBet(o.t, o.v, `${pos} ${o.l}`)}
                  className={`py-2.5 rounded-xl ${active ? 'bg-[#ffa82e] text-white' : 'bg-[#f7f8ff] text-[#1e2637]'}`}
                >
                  {o.l}
                </button>
              );
            })}
          </div>

          {pos !== 'SUM' && (
            <div className="grid grid-cols-5 gap-2">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
                const active = bets.some((b) => b.pos === pos && b.betType === 'number' && b.value === n);
                return (
                  <button
                    key={n}
                    onClick={() => toggleBet('number', n, `${pos} #${n}`)}
                    className={`py-2.5 rounded-full font-bold text-sm border ${
                      active ? 'bg-[#f95959] text-white border-[#f95959]' : 'bg-white text-[#1e2637] border-slate-200'
                    }`}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
            <input
              type="number"
              min={1}
              value={amount}
              onChange={(e) => setAmount(Math.max(1, Number(e.target.value)))}
              className="w-24 px-3 py-2 rounded-xl bg-[#f7f8ff] border border-slate-200 font-bold text-sm"
            />
            <button
              disabled={bets.length === 0 || playing}
              onClick={play}
              className="flex-1 py-2.5 rounded-full coral-gradient text-white font-bold text-sm disabled:opacity-40"
            >
              {playing ? 'Drawing...' : `Bet ${bets.length} Pick(s) • ₹${bets.length * amount}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
