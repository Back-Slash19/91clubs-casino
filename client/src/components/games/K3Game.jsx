import React, { useState } from 'react';
import { ChevronLeft, Headset, RefreshCw } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

const SUM_MULTIPLIERS = [
  { s: 3, m: '207.36X', red: true }, { s: 4, m: '69.12X', red: false }, { s: 5, m: '34.56X', red: true }, { s: 6, m: '20.74X', red: false },
  { s: 7, m: '13.83X', red: true }, { s: 8, m: '9.88X', red: false }, { s: 9, m: '8.3X', red: true }, { s: 10, m: '7.68X', red: false },
  { s: 11, m: '7.68X', red: true }, { s: 12, m: '8.3X', red: false }, { s: 13, m: '9.88X', red: true }, { s: 14, m: '13.83X', red: false },
  { s: 15, m: '20.74X', red: true }, { s: 16, m: '34.56X', red: false }, { s: 17, m: '69.12X', red: true }, { s: 18, m: '207.36X', red: false }
];

const PIP_MAP = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8]
};

function DiceFace({ value, spinning }) {
  const pips = PIP_MAP[value] || [4];
  return (
    <div
      className={`w-13 h-13 rounded-xl bg-gradient-to-br from-[#ff6b6b] to-[#d92626] p-2 grid grid-cols-3 grid-rows-3 gap-0.5 shadow-lg transition-transform duration-150 ${
        spinning ? 'animate-spin scale-110' : ''
      }`}
    >
      {Array.from({ length: 9 }, (_, idx) => (
        <div key={idx} className="flex items-center justify-center">
          {pips.includes(idx) && <span className="w-2 h-2 rounded-full bg-white shadow-xs" />}
        </div>
      ))}
    </div>
  );
}

export default function K3Game({ onBack, onOpenWallet }) {
  const { user, addToast, refreshUser } = useAuth();
  const [subTab, setSubTab] = useState('total');
  const [dice, setDice] = useState([2, 4, 6]);
  const [amount, setAmount] = useState(10);
  const [bets, setBets] = useState([]);
  const [playing, setPlaying] = useState(false);

  const toggleBet = (betType, value, label) => {
    setBets((prev) => {
      const exists = prev.find((b) => b.betType === betType && b.value === value);
      if (exists) return prev.filter((b) => !(b.betType === betType && b.value === value));
      return [...prev, { betType, value, label, amount }];
    });
  };

  const play = async () => {
    if (bets.length === 0 || playing) return;
    setPlaying(true);
    const spinInterval = setInterval(() => {
      setDice([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]);
    }, 90);
    try {
      const res = await apiFetch('/api/games/k3/play', {
        method: 'POST',
        body: JSON.stringify({ bets: bets.map((b) => ({ ...b, amount })) })
      });
      await new Promise((r) => setTimeout(r, 650));
      clearInterval(spinInterval);
      setDice(res.dice);
      refreshUser();
      if (res.totalPayout > 0) {
        addToast('K3 Win!', `Dice [${res.dice.join(', ')}] Sum ${res.sum} — Won +₹${res.totalPayout}!`, 'success');
      } else {
        addToast('K3 Result', `Dice [${res.dice.join(', ')}] Sum ${res.sum}`, 'info');
      }
      setBets([]);
    } catch (err) {
      clearInterval(spinInterval);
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
          <div className="font-bold text-base">K3 Lotre</div>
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

        {/* Green Slot Frame with 3 Red Dice */}
        <div className="card-91 p-4">
          <div className="text-xs text-[#768096] mb-2 flex justify-between">
            <span>K3 1Min Instant</span>
            <span className="font-bold text-[#1e2637]">Sum: {dice[0] + dice[1] + dice[2]}</span>
          </div>
          <div className="bg-[#0b5d3b] p-4 rounded-2xl border-4 border-[#18b660] grid grid-cols-3 gap-3">
            {dice.map((d, i) => (
              <div key={i} className="bg-[#1f2937] rounded-xl py-4 flex items-center justify-center">
                <DiceFace value={d} spinning={playing} />
              </div>
            ))}
          </div>
        </div>

        {/* 4 Sub Tabs */}
        <div className="card-91 p-3 space-y-3">
          <div className="grid grid-cols-4 gap-1 bg-[#f7f8ff] p-1 rounded-xl text-xs font-bold">
            {[
              { id: 'total', label: 'Total' },
              { id: '2same', label: '2 same' },
              { id: '3same', label: '3 same' },
              { id: 'different', label: 'Different' }
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id)}
                className={`py-2 rounded-lg ${subTab === t.id ? 'coral-gradient text-white' : 'text-[#768096]'}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {subTab === 'total' && (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-2">
                {SUM_MULTIPLIERS.map((item) => {
                  const active = bets.some((b) => b.betType === 'total' && b.value === item.s);
                  return (
                    <button
                      key={item.s}
                      onClick={() => toggleBet('total', item.s, `Sum ${item.s}`)}
                      className={`p-2 rounded-xl border text-center transition ${
                        active ? 'ring-2 ring-[#f95959] bg-rose-50' : 'border-slate-100 bg-[#f7f8ff]'
                      }`}
                    >
                      <div className={`w-8 h-8 mx-auto rounded-full flex items-center justify-center text-white font-black text-sm ${item.red ? 'bg-[#fb5b5b]' : 'bg-[#18b660]'}`}>
                        {item.s}
                      </div>
                      <div className="text-[10px] text-[#768096] mt-1 font-semibold">{item.m}</div>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-4 gap-2 text-xs font-bold text-white">
                <button onClick={() => toggleBet('size', 'big', 'Big')} className={`py-2.5 rounded-xl bg-[#ffa82e] ${bets.some((b) => b.value === 'big') ? 'ring-2 ring-black' : ''}`}>Big 1.92X</button>
                <button onClick={() => toggleBet('size', 'small', 'Small')} className={`py-2.5 rounded-xl bg-[#6da7f4] ${bets.some((b) => b.value === 'small') ? 'ring-2 ring-black' : ''}`}>Small 1.92X</button>
                <button onClick={() => toggleBet('parity', 'odd', 'Odd')} className={`py-2.5 rounded-xl bg-[#fb5b5b] ${bets.some((b) => b.value === 'odd') ? 'ring-2 ring-black' : ''}`}>Odd 1.92X</button>
                <button onClick={() => toggleBet('parity', 'even', 'Even')} className={`py-2.5 rounded-xl bg-[#18b660] ${bets.some((b) => b.value === 'even') ? 'ring-2 ring-black' : ''}`}>Even 1.92X</button>
              </div>
            </div>
          )}

          {subTab === '2same' && (
            <div className="grid grid-cols-6 gap-2">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  onClick={() => toggleBet('2same', n, `${n}${n}`)}
                  className={`py-3 rounded-xl font-bold text-sm ${bets.some((b) => b.betType === '2same' && b.value === n) ? 'bg-[#b658fe] text-white' : 'bg-[#f7f8ff] text-[#1e2637]'}`}
                >
                  {n}{n}
                </button>
              ))}
            </div>
          )}

          {subTab === '3same' && (
            <div className="space-y-2">
              <div className="grid grid-cols-6 gap-2">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    onClick={() => toggleBet('3same', n, `${n}${n}${n}`)}
                    className={`py-3 rounded-xl font-bold text-xs ${bets.some((b) => b.betType === '3same' && b.value === n) ? 'bg-[#b658fe] text-white' : 'bg-[#f7f8ff] text-[#1e2637]'}`}
                  >
                    {n}{n}{n}
                  </button>
                ))}
              </div>
              <button
                onClick={() => toggleBet('3same', 'any', 'Any 3 same')}
                className={`w-full py-2.5 rounded-xl font-bold text-xs ${bets.some((b) => b.value === 'any') ? 'bg-[#fb5b5b] text-white' : 'bg-rose-50 text-[#fb5b5b]'}`}
              >
                Any 3 same (34.56X)
              </button>
            </div>
          )}

          {subTab === 'different' && (
            <div className="grid grid-cols-2 gap-2 text-xs font-bold">
              <button onClick={() => toggleBet('different', '3diff', '3 Different')} className={`py-3 rounded-xl ${bets.some((b) => b.value === '3diff') ? 'bg-[#b658fe] text-white' : 'bg-[#f7f8ff] text-[#1e2637]'}`}>3 Different (34.56X)</button>
              <button onClick={() => toggleBet('different', 'consecutive', '3 Consecutive')} className={`py-3 rounded-xl ${bets.some((b) => b.value === 'consecutive') ? 'bg-[#fb5b5b] text-white' : 'bg-[#f7f8ff] text-[#1e2637]'}`}>3 Consecutive (8.64X)</button>
            </div>
          )}

          {/* Bet Stake & Play */}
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
              {playing ? 'Rolling...' : `Bet ${bets.length} Pick(s) • ₹${bets.length * amount}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
