import React, { useState } from 'react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

const DEFAULT_SEGMENTS = [
  { label: '0x', multiplier: 0, color: '#334155' },
  { label: '0.5x', multiplier: 0.5, color: '#ef4444' },
  { label: '1.5x', multiplier: 1.5, color: '#3b82f6' },
  { label: '2x', multiplier: 2, color: '#10b981' },
  { label: '3x', multiplier: 3, color: '#8b5cf6' },
  { label: '5x', multiplier: 5, color: '#f59e0b' },
  { label: '10x', multiplier: 10, color: '#ec4899' }
];

export default function WheelGame({ segments = DEFAULT_SEGMENTS }) {
  const { user, addToast, refreshUser } = useAuth();
  const [amount, setAmount] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [lastOutcome, setLastOutcome] = useState(null);

  const sliceAngle = 360 / segments.length;

  const spin = async () => {
    if (spinning) return;
    setSpinning(true);
    try {
      const res = await apiFetch('/api/games/wheel/spin', {
        method: 'POST',
        body: JSON.stringify({ amount: Number(amount) })
      });
      const targetAngle = 360 - (res.segmentIndex * sliceAngle + sliceAngle / 2);
      const nextRot = rotation - (rotation % 360) + 360 * 5 + targetAngle;
      setRotation(nextRot);

      setTimeout(() => {
        setSpinning(false);
        setLastOutcome(res);
        refreshUser();
        if (res.payout > 0) {
          addToast('Wheel Win!', `Landed on ${res.segment.label} — Won +₹${res.payout}!`, 'success');
        } else {
          addToast('No Luck', `Landed on ${res.segment.label}`, 'warning');
        }
      }, 3100);
    } catch (err) {
      setSpinning(false);
      addToast('Error', err.message, 'warning');
    }
  };

  return (
    <div className="space-y-3 pb-6">
      {/* Top Info Banner */}
      <div
        className="rounded-[12px] p-4 text-white relative overflow-hidden shadow-sm"
        style={{ background: 'linear-gradient(180deg, #ff5f5f 0%, #ff8b7b 100%)' }}
      >
        <div className="flex items-center justify-between text-xs opacity-95">
          <span>Available Balance</span>
          <span className="font-bold">Total Bet: ₹{Number(user?.total_wagered || 0).toFixed(2)}</span>
        </div>
        <div className="text-[24px] font-bold mt-1">₹{Number(user?.coins || 0).toFixed(2)}</div>

        {/* Wheel Stage */}
        <div className="relative flex items-center justify-center my-4">
          {/* Top Pointer */}
          <img
            src="/assets/turn-select.png"
            alt=""
            className="w-10 h-12 object-contain absolute -top-3 z-20 pointer-events-none drop-shadow"
          />

          {/* Spinning 91CLUB Wheel with Value Labels */}
          <div className="relative w-[270px] h-[270px] flex items-center justify-center">
            <div
              className="w-full h-full relative transition-transform duration-[3000ms] ease-out"
              style={{ transform: `rotate(${rotation}deg)` }}
            >
              <img
                src="/assets/turn-wheel.png"
                alt="Wheel of fortune"
                className="w-full h-full object-contain block"
              />
              {segments.map((s, i) => (
                <div
                  key={i}
                  className="absolute inset-0 flex items-start justify-center pt-[32px] pointer-events-none"
                  style={{ transform: `rotate(${i * sliceAngle + sliceAngle / 2}deg)` }}
                >
                  <span className="px-1.5 py-0.5 rounded-full bg-black/45 text-[#fff7c2] text-[12px] font-black tracking-tight shadow-sm border border-white/25">
                    {s.label}
                  </span>
                </div>
              ))}
            </div>
            {/* Center Start Button */}
            <button
              onClick={spin}
              disabled={spinning}
              className="absolute inset-0 m-auto w-[78px] h-[78px] flex items-center justify-center z-10 hover:scale-105 active:scale-95 transition disabled:opacity-70"
            >
              <img src="/assets/turn-start-btn.png" alt="Start" className="w-full h-full object-contain drop-shadow-lg" />
            </button>
          </div>
        </div>

        <div className="text-center text-[12px] opacity-95">
          Tap <span className="font-bold">START</span> to spin the Wheel of fortune
        </div>
      </div>

      {/* Bet Controls Card */}
      <div className="bg-white rounded-[10px] p-4 space-y-3 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-medium text-[#1e2637]">Bet Amount</span>
          <span className="text-[12px] text-[#768096]">Win up to 10x</span>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {[10, 50, 100, 500, 1000].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setAmount(v)}
              disabled={spinning}
              className={`h-[34px] rounded-[6px] text-[12px] font-medium border ${
                Number(amount) === v
                  ? 'border-[#f95959] bg-rose-50 text-[#f95959]'
                  : 'border-[#e8e8ee] bg-[#f7f8ff] text-[#1e2637]'
              }`}
            >
              ₹{v}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 bg-[#f7f8ff] rounded-full px-3.5 h-[40px]">
          <span className="text-[#f95959] font-bold">₹</span>
          <input
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            disabled={spinning}
            className="flex-1 bg-transparent text-[14px] font-bold text-[#1e2637] outline-none"
          />
        </div>

        <button
          onClick={spin}
          disabled={spinning}
          className="w-full h-[42px] rounded-full text-white text-[15px] font-bold shadow disabled:opacity-60"
          style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
        >
          {spinning ? 'Spinning...' : 'SPIN WHEEL'}
        </button>

        {lastOutcome && (
          <div className="p-3 rounded-[8px] bg-[#f7f8ff] flex items-center justify-between text-xs">
            <span className="text-[#768096]">
              Result: <b className="text-[#1e2637]">{lastOutcome.segment.label}</b>
            </span>
            <span className={`font-bold ${lastOutcome.payout > 0 ? 'text-[#18b660]' : 'text-[#fb5b5b]'}`}>
              {lastOutcome.payout > 0 ? `+₹${lastOutcome.payout}` : `-₹${amount}`}
            </span>
          </div>
        )}
      </div>

      {/* Event Description / Multiplier Table */}
      <div className="bg-white rounded-[10px] p-4 space-y-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
        <div className="text-[15px] font-medium text-[#1e2637]">Event Description</div>
        <div className="border border-[#ebedf0] rounded-[8px] overflow-hidden text-xs">
          <div
            className="grid grid-cols-2 text-white font-medium py-2 px-3 text-center"
            style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
          >
            <span>Segment</span>
            <span>Multiplier</span>
          </div>
          {segments.map((s, i) => (
            <div key={i} className="grid grid-cols-2 py-2 px-3 text-center border-t border-[#f2f3f5] text-[#768096]">
              <span className="font-medium text-[#1e2637]">{s.label}</span>
              <span className="text-[#f95959] font-bold">{s.multiplier}x</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
