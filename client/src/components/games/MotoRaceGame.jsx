import React, { useState } from 'react';
import { ChevronLeft, Trophy } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

export default function MotoRaceGame({ onBack }) {
  const { addToast, refreshUser } = useAuth();
  const [position, setPosition] = useState('1st');
  const [amount, setAmount] = useState(10);
  const [bets, setBets] = useState([]);
  const [ranking, setRanking] = useState([3, 7, 1]);
  const [racing, setRacing] = useState(false);
  const [progress, setProgress] = useState([12, 12, 12, 12, 12]);

  const toggleBet = (betType, value, label) => {
    setBets((prev) => {
      const exists = prev.find((b) => b.position === position && b.betType === betType && b.value === value);
      if (exists) return prev.filter((b) => !(b.position === position && b.betType === betType && b.value === value));
      return [...prev, { position, betType, value, label, amount }];
    });
  };

  const race = async () => {
    if (bets.length === 0 || racing) return;
    setRacing(true);
    setProgress([10, 10, 10, 10, 10]);
    const raceTimer = setInterval(() => {
      setProgress((prev) => prev.map((p) => Math.min(88, p + 6 + Math.random() * 14)));
    }, 100);
    try {
      const res = await apiFetch('/api/games/motorace/play', {
        method: 'POST',
        body: JSON.stringify({ bets: bets.map((b) => ({ ...b, amount })) })
      });
      await new Promise((r) => setTimeout(r, 900));
      clearInterval(raceTimer);
      setProgress([92, 82, 74, 58, 45]);
      setRanking(res.ranking);
      refreshUser();
      if (res.totalPayout > 0) {
        addToast('MotoRace Win!', `Top 3: #${res.ranking.join(', #')} — Won +₹${res.totalPayout}!`, 'success');
      } else {
        addToast('Race Finished', `Top 3: #${res.ranking.join(', #')}`, 'info');
      }
      setBets([]);
    } catch (err) {
      clearInterval(raceTimer);
      addToast('Error', err.message, 'warning');
    } finally {
      setRacing(false);
    }
  };

  return (
    <div className="app-shell pb-10 bg-[#f7f8ff]">
      <div className="bg-white px-4 py-3 flex items-center justify-between border-b border-slate-100">
        <button onClick={onBack}><ChevronLeft className="w-6 h-6 text-[#1e2637]" /></button>
        <div className="font-bold text-base text-[#1e2637]">MotoRace</div>
        <div className="w-6" />
      </div>

      <div className="p-4 space-y-3">
        {/* Animated Race Track Banner */}
        <div className="rounded-2xl bg-gradient-to-b from-[#1e2637] to-[#0f172a] p-4 text-white space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-amber-400 font-bold">MotoRace Grand Prix</div>
              <div className="text-sm font-black">{racing ? 'Racing to the finish...' : 'Top 3 Finishers'}</div>
            </div>
            <div className="flex gap-1.5">
              {ranking.map((r, i) => (
                <div key={i} className="w-8 h-8 rounded-full bg-[#f95959] border-2 border-amber-400 flex items-center justify-center font-black text-xs">
                  #{r}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 border-r-4 border-dashed border-amber-400/80 pr-2">
            {ranking.map((bikeNum, idx) => (
              <div key={idx} className="h-6 bg-slate-800/80 rounded-full relative overflow-hidden flex items-center">
                <div
                  className="absolute transition-all duration-150 flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#f95959] text-[10px] font-black shadow"
                  style={{ left: `calc(${progress[idx] || 15}% - 24px)` }}
                >
                  🏍️ #{bikeNum}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Betting Area */}
        <div className="card-91 overflow-hidden">
          <div className="coral-gradient text-white px-4 py-2.5 font-bold text-sm flex items-center gap-2">
            <Trophy className="w-4 h-4" /> Betting Area
          </div>

          <div className="p-4 space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {['1st', '2nd', '3rd'].map((p) => (
                <button
                  key={p}
                  onClick={() => setPosition(p)}
                  className={`py-2 rounded-xl text-xs font-bold ${position === p ? 'coral-gradient text-white' : 'bg-[#f7f8ff] text-[#768096]'}`}
                >
                  {p} Number
                </button>
              ))}
            </div>

            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
                const active = bets.some((b) => b.position === position && b.betType === 'number' && b.value === n);
                return (
                  <button
                    key={n}
                    onClick={() => toggleBet('number', n, `${position} #${n}`)}
                    className={`py-2.5 rounded-xl font-black text-sm border ${
                      active ? 'bg-[#f95959] text-white border-[#f95959]' : 'bg-[#f7f8ff] text-[#1e2637] border-slate-200'
                    }`}
                  >
                    {n}
                    <div className="text-[9px] font-normal opacity-75">9.8X</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-4 gap-2 text-xs font-bold">
              {[
                { t: 'parity', v: 'odd', l: 'Odd 2X' },
                { t: 'parity', v: 'even', l: 'Even 2X' },
                { t: 'size', v: 'big', l: 'Big 2X' },
                { t: 'size', v: 'small', l: 'Small 2X' }
              ].map((o) => {
                const active = bets.some((b) => b.position === position && b.betType === o.t && b.value === o.v);
                return (
                  <button
                    key={o.v}
                    onClick={() => toggleBet(o.t, o.v, `${position} ${o.l}`)}
                    className={`py-2.5 rounded-xl ${active ? 'bg-[#ffa82e] text-white' : 'bg-[#f7f8ff] text-[#1e2637]'}`}
                  >
                    {o.l}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
              <input
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(Math.max(1, Number(e.target.value)))}
                className="w-24 px-3 py-2 rounded-xl bg-[#f7f8ff] border border-slate-200 font-bold text-sm"
              />
              <button
                disabled={bets.length === 0 || racing}
                onClick={race}
                className="flex-1 py-2.5 rounded-full coral-gradient text-white font-bold text-sm disabled:opacity-40"
              >
                {racing ? 'Racing...' : `Start Race (${bets.length} Pick) • ₹${bets.length * amount}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
