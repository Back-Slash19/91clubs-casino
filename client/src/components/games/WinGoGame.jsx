import React, { useEffect, useState, useCallback, useRef } from 'react';
import { HelpCircle, X, ChevronLeft, Volume2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

const VARIANTS = [
  { id: '30s', label: 'Win Go\n30s' },
  { id: '1m', label: 'Win Go\n1Min' },
  { id: '3m', label: 'Win Go\n3Min' },
  { id: '5m', label: 'Win Go\n5Min' }
];

const BALL_IMGS = [
  'https://91appte.com/assets/png/n0-30bd92d1.webp',
  'https://91appte.com/assets/png/n1-dfccbff5.webp',
  'https://91appte.com/assets/png/n2-c2913607.webp',
  'https://91appte.com/assets/png/n3-f92c313f.webp',
  'https://91appte.com/assets/png/n4-cb84933b.webp',
  'https://91appte.com/assets/png/n5-49d0e9c5.webp',
  'https://91appte.com/assets/png/n6-a56e0b9a.webp',
  'https://91appte.com/assets/png/n7-5961a17f.webp',
  'https://91appte.com/assets/png/n8-d4d951a4.webp',
  'https://91appte.com/assets/png/n9-a20f6f42.webp'
];

const AUDIO_URLS = {
  tick: 'https://91appte.com/assets/mp3/di1-0f3d86cb.mp3',
  finalTick: 'https://91appte.com/assets/mp3/di2-ad9aa8fb.mp3',
  win: 'https://91appte.com/assets/mp3/win_explode-4f48dde5.mp3',
  lose: 'https://91appte.com/assets/mp3/lost_explode-c3dc8a78.mp3'
};

const audioCache = {};
let audioCtx = null;

function getAudioCtx() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playSynthTone(kind = 'tick') {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'finalTick') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1280, now);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.29);
    } else if (kind === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.1);
      osc.frequency.setValueAtTime(783.99, now + 0.2);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.46);
    } else if (kind === 'lose') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.3);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.33);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.15);
    }
  } catch {
    // Ignore audio errors
  }
}

function preloadAudio(url) {
  if (typeof Audio === 'undefined') return null;
  if (!audioCache[url]) {
    const a = new Audio(url);
    a.preload = 'auto';
    a.volume = 0.8;
    audioCache[url] = a;
  }
  return audioCache[url];
}

function play91Audio(url, kind = 'tick') {
  try {
    getAudioCtx();
    const audio = preloadAudio(url);
    if (!audio || audio.readyState < 3) {
      playSynthTone(kind);
      return;
    }
    audio.currentTime = 0;
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => playSynthTone(kind));
    }
  } catch {
    playSynthTone(kind);
  }
}

const VARIANT_DURATIONS = { '30s': 30, '1m': 60, '3m': 180, '5m': 300 };
const VARIANT_CODES = { '30s': '10005', '1m': '10001', '3m': '10002', '5m': '10003' };

function buildFallbackHistoryPage(variant, page, limit = 10) {
  const dur = VARIANT_DURATIONS[variant] || 30;
  const code = VARIANT_CODES[variant] || '10005';
  const nowMs = Date.now();
  const items = [];
  for (let i = 0; i < limit; i++) {
    const step = (page - 1) * limit + i + 1;
    const istMs = nowMs - step * dur * 1000 + 330 * 60 * 1000;
    const d = new Date(istMs);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const secs = d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds();
    const slot = Math.floor(secs / dur) + 1;
    const roundCode = `${yyyy}${mm}${dd}${code}${String(slot).padStart(4, '0')}`;
    let hash = 2166136261;
    for (let c = 0; c < roundCode.length; c++) {
      hash ^= roundCode.charCodeAt(c);
      hash = Math.imul(hash, 16777619);
    }
    const num = Math.abs(hash) % 10;
    const colors = num === 0 ? ['red', 'violet'] : num === 5 ? ['green', 'violet'] : num % 2 === 1 ? ['green'] : ['red'];
    items.push({ round_code: roundCode, result: { number: num, colors } });
  }
  return items;
}

function BallIcon({ num, size = 'md' }) {
  const dims = size === 'sm' ? 'w-6 h-6' : 'w-11 h-11';
  const src = BALL_IMGS[Number(num)] || BALL_IMGS[0];
  return <img src={src} alt={String(num)} className={`${dims} object-contain select-none`} />;
}

export default function WinGoGame({ onBack, onOpenWallet }) {
  const { user, socket, addToast, refreshUser } = useAuth();
  const [variant, setVariant] = useState('30s');
  const [roundCode, setRoundCode] = useState('---');
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [recent, setRecent] = useState([]);
  const [activeBets, setActiveBets] = useState([]);
  const [myBets, setMyBets] = useState([]);
  const [historyTab, setHistoryTab] = useState('game');
  const [multChip, setMultChip] = useState(1);

  const [slip, setSlip] = useState(null);
  const [baseBalance, setBaseBalance] = useState(1);
  const [quantity, setQuantity] = useState(1);
  const [agreeRules, setAgreeRules] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [settledModal, setSettledModal] = useState(null);
  const [autoClose, setAutoClose] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const soundRef = useRef(true);
  soundRef.current = soundOn;
  const lastSoundKeyRef = useRef('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1500);
  const [pageRows, setPageRows] = useState([]);

  const loadHistoryPage = useCallback(async (v = variant, p = page) => {
    try {
      const data = await apiFetch(`/api/games/color/history?variant=${v}&page=${p}&limit=10`);
      if (Array.isArray(data.items) && data.items.length > 0) {
        setPageRows(data.items);
        setTotalPages(data.totalPages || 1500);
        return;
      }
      setPageRows(buildFallbackHistoryPage(v, p, 10));
      setTotalPages(1500);
    } catch {
      setPageRows(buildFallbackHistoryPage(v, p, 10));
      setTotalPages(1500);
    }
  }, [variant, page]);

  const loadState = useCallback(async (v = variant) => {
    try {
      const [st, hist] = await Promise.all([
        apiFetch(`/api/games/color/state?variant=${v}`),
        apiFetch('/api/games/history')
      ]);
      setRoundCode(st.roundCode);
      setSecondsLeft(st.secondsLeft);
      setActiveBets(st.myBets || []);
      setRecent(st.recent || []);
      if (st.totalPages) setTotalPages(st.totalPages);
      setMyBets((hist.bets || []).filter((b) => b.game_key === 'color_prediction'));
    } catch (err) {
      console.error(err);
    }
  }, [variant]);

  useEffect(() => {
    loadState(variant);
  }, [variant, loadState]);

  useEffect(() => {
    loadHistoryPage(variant, page);
  }, [variant, page, loadHistoryPage]);

  useEffect(() => {
    Object.values(AUDIO_URLS).forEach(preloadAudio);
    const unlock = () => {
      getAudioCtx();
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  useEffect(() => {
    if (!autoClose || !settledModal) return;
    const t = setTimeout(() => setSettledModal(null), 3000);
    return () => clearTimeout(t);
  }, [autoClose, settledModal]);

  useEffect(() => {
    if (!socket) return;
    const onTick = (d) => {
      if (d.variant !== variant) return;
      setRoundCode(d.roundCode);
      setSecondsLeft(d.secondsLeft);
      if (d.secondsLeft <= 5) {
        setSlip(null);
      }
      if (soundRef.current && d.secondsLeft <= 5 && d.secondsLeft >= 1) {
        const key = `${d.roundCode}:${d.secondsLeft}`;
        if (lastSoundKeyRef.current !== key) {
          lastSoundKeyRef.current = key;
          const kind = d.secondsLeft === 1 ? 'finalTick' : 'tick';
          play91Audio(d.secondsLeft === 1 ? AUDIO_URLS.finalTick : AUDIO_URLS.tick, kind);
        }
      }
    };
    const onResult = (d) => {
      if (d.variant !== variant) return;
      setRecent((prev) => [{ round_code: d.roundCode, result: { number: d.number, colors: d.colors } }, ...prev].slice(0, 20));
      setActiveBets([]);
      if (page === 1) {
        loadHistoryPage(variant, 1);
      }
    };
    const onSettled = (d) => {
      refreshUser();
      loadState(variant);
      setSettledModal(d);
      if (soundRef.current) {
        play91Audio(d.status === 'won' ? AUDIO_URLS.win : AUDIO_URLS.lose, d.status === 'won' ? 'win' : 'lose');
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
  }, [socket, variant, refreshUser, loadState]);

  const openSlip = (betType, value, label, colorClass) => {
    if (secondsLeft <= 5) {
      return addToast('Locked', 'Betting is locked in the last 5 seconds', 'warning');
    }
    setQuantity(multChip);
    setSlip({ betType, value, label, colorClass });
  };

  const confirmBet = async () => {
    if (!slip) return;
    const totalAmount = baseBalance * quantity;
    setPlacing(true);
    try {
      const res = await apiFetch('/api/games/color/bet', {
        method: 'POST',
        body: JSON.stringify({ variant, betType: slip.betType, value: slip.value, amount: totalAmount })
      });
      setActiveBets((prev) => [...prev, res.bet]);
      refreshUser();
      if (soundRef.current) play91Audio(AUDIO_URLS.tick, 'tick');
      addToast('Bet Placed', `₹${totalAmount} on ${slip.label} (Win Go ${variant})`, 'success');
      setSlip(null);
    } catch (err) {
      addToast('Bet Failed', err.message, 'warning');
    } finally {
      setPlacing(false);
    }
  };

  const clamped = Math.max(0, secondsLeft);
  const minStr = String(Math.floor(clamped / 60)).padStart(2, '0');
  const secStr = String(clamped % 60).padStart(2, '0');
  const locked = secondsLeft <= 5;

  const digitFreq = Array.from({ length: 10 }, (_, n) => recent.filter((r) => r.result.number === n).length);
  const digitMissing = Array.from({ length: 10 }, (_, n) => {
    const idx = recent.findIndex((r) => r.result.number === n);
    return idx === -1 ? recent.length : idx;
  });

  return (
    <div className="app-shell pb-10 bg-[#f7f8ff]">
      {/* Fixed 91CLUB Coral Header + Seamless Curved Backdrop */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-full max-w-[400px] coral-gradient text-white px-3 h-[46px] flex items-center justify-between z-40">
        <button onClick={onBack} className="p-1 text-white">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <img src="https://91appte.com/logo2.png" alt="91CLUB" className="h-6 object-contain" />
        <div className="flex items-center gap-3">
          <button onClick={() => addToast('Customer Service', '24/7 Win Go Support Online', 'info')}>
            <img src="https://91appte.com/assets/png/kefu-b361c42f.webp" alt="Support" className="w-6 h-6 object-contain" />
          </button>
          <button onClick={() => setSoundOn((s) => !s)} title={soundOn ? 'Mute Sound' : 'Enable Sound'}>
            <img
              src={soundOn ? 'https://91appte.com/assets/png/voice-62dbf38c.webp' : 'https://91appte.com/assets/png/voice-off-633f5ccc.webp'}
              alt="Sound"
              className="w-6 h-6 object-contain"
            />
          </button>
        </div>
      </div>
      <div className="coral-gradient rounded-b-[28px] pt-[50px] pb-28" />

      {/* Wallet Balance Card (#f6f6f6 + wave background) */}
      <div className="px-3 -mt-26 space-y-3">
        <div
          className="rounded-2xl p-4 text-center shadow-sm bg-[#f6f6f6] bg-cover bg-center"
          style={{ backgroundImage: 'url(https://91appte.com/assets/png/walletbg-f5c62a26.webp)' }}
        >
          <div className="flex items-center justify-center gap-2 text-2xl font-black text-[#1e2637]">
            <span>₹{Number(user?.coins || 0).toFixed(2)}</span>
            <button onClick={refreshUser}>
              <img src="https://91appte.com/assets/png/refireshIcon-2bc1b49f.webp" alt="Refresh" className="w-4 h-4 object-contain" />
            </button>
          </div>
          <div className="text-xs text-[#768096] mt-0.5">Wallet balance</div>
          <div className="grid grid-cols-2 gap-4 mt-4">
            <button onClick={() => onOpenWallet('withdraw')} className="py-2 rounded-full bg-[#fb5b5b] text-white font-bold text-sm shadow">
              Withdraw
            </button>
            <button onClick={() => onOpenWallet('deposit')} className="py-2 rounded-full bg-[#18b660] text-white font-bold text-sm shadow">
              Deposit
            </button>
          </div>
        </div>

        {/* Announcement Bar */}
        <div className="bg-white rounded-full px-3 py-1.5 flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2 overflow-hidden flex-1">
            <Volume2 className="w-4 h-4 text-[#f95959] shrink-0" />
            <div className="overflow-hidden text-xs text-[#1e2637] flex-1">
              <div className="animate-marquee">
                Welcome to 91CLUB Win Go! Predict Green, Red, Violet, Big/Small or exact numbers 0-9 every 30s!
              </div>
            </div>
          </div>
          <button onClick={() => setShowHowToPlay(true)} className="px-3 py-1 rounded-full coral-gradient text-white text-[11px] font-bold shrink-0">
            🔥 Detail
          </button>
        </div>

        {/* 4 Variant Timer Tabs */}
        <div className="bg-[#f6f6f6] rounded-xl p-1.5 grid grid-cols-4 gap-1 shadow-xs">
          {VARIANTS.map((v) => (
            <button
              key={v.id}
              onClick={() => { setVariant(v.id); setPage(1); }}
              className={`py-2.5 px-1 rounded-xl flex flex-col items-center gap-1 text-xs font-bold whitespace-pre-line leading-tight transition ${
                variant === v.id ? 'coral-gradient-v text-white shadow' : 'text-[#768096]'
              }`}
            >
              <img
                src={variant === v.id ? 'https://91appte.com/assets/png/time_a-f83ed4c7.webp' : 'https://91appte.com/assets/png/time-5d4e96a3.webp'}
                alt="Timer"
                className="w-8 h-8 object-contain"
              />
              <span>{v.label}</span>
            </button>
          ))}
        </div>

        {/* Exact wingoissue-0c200440.webp Ticket */}
        <div
          className="rounded-2xl p-4 text-white grid grid-cols-2 gap-3 bg-cover bg-center min-h-[124px]"
          style={{ backgroundImage: 'url(https://91appte.com/assets/png/wingoissue-0c200440.webp)' }}
        >
          <div className="pr-2 flex flex-col justify-between">
            <button
              type="button"
              onClick={() => setShowHowToPlay(true)}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-white/80 text-xs font-semibold w-fit"
            >
              <HelpCircle className="w-3.5 h-3.5" /> How to play
            </button>
            <div className="text-sm font-bold mt-2">Win Go {variant}</div>
            <div className="flex gap-1.5 mt-2">
              {recent.slice(0, 5).map((r, i) => (
                <BallIcon key={i} num={r.result.number} size="sm" />
              ))}
            </div>
          </div>

          <div className="text-right flex flex-col justify-between">
            <div className="text-sm font-semibold">Time remaining</div>
            <div className="flex justify-end gap-1 my-1.5 font-mono text-2xl font-black">
              <span className="bg-[#f7f8ff] text-[#1e2637] px-2 py-1 rounded">{minStr[0]}</span>
              <span className="bg-white text-[#1e2637] px-2 py-1 rounded">{minStr[1]}</span>
              <span className="px-0.5">:</span>
              <span className="bg-white text-[#1e2637] px-2 py-1 rounded">{secStr[0]}</span>
              <span className="bg-[#f7f8ff] text-[#1e2637] px-2 py-1 rounded">{secStr[1]}</span>
            </div>
            <div className="font-mono text-sm font-bold tracking-wide">{roundCode}</div>
          </div>
        </div>

        {/* Betting Area */}
        <div className="card-91 p-3.5 space-y-3.5 relative overflow-hidden">
          {locked && (
            <div className="absolute inset-0 z-10 bg-black/60 rounded-xl flex items-center justify-center gap-4">
              <div className="w-24 h-32 bg-[#f6f6f6] rounded-2xl flex items-center justify-center text-7xl font-black text-[#f95959] shadow-2xl">
                {secStr[0]}
              </div>
              <div className="w-24 h-32 bg-[#f6f6f6] rounded-2xl flex items-center justify-center text-7xl font-black text-[#f95959] shadow-2xl">
                {secStr[1]}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5">
            <button onClick={() => openSlip('color', 'green', 'Green', 'bg-[#18b660]')} className="py-3 rounded-tr-xl rounded-bl-xl bg-[#18b660] text-white font-bold text-base shadow">
              Green
            </button>
            <button onClick={() => openSlip('color', 'violet', 'Violet', 'bg-[#c86eff]')} className="py-3 rounded-md bg-[#c86eff] text-white font-bold text-base shadow">
              Violet
            </button>
            <button onClick={() => openSlip('color', 'red', 'Red', 'bg-[#fb5b5b]')} className="py-3 rounded-tl-xl rounded-br-xl bg-[#fb5b5b] text-white font-bold text-base shadow">
              Red
            </button>
          </div>

          {/* Real 3D Glossy n0-n9 Balls */}
          <div className="bg-[#f7f8ff] p-3 rounded-xl grid grid-cols-5 gap-2.5 place-items-center">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <button
                key={n}
                onClick={() => openSlip('number', n, `Number ${n}`, n % 2 === 1 ? 'bg-[#18b660]' : 'bg-[#fb5b5b]')}
                className="hover:scale-105 transition"
              >
                <BallIcon num={n} />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              onClick={() => {
                const rand = Math.floor(Math.random() * 10);
                openSlip('number', rand, `Random #${rand}`, 'bg-[#f95959]');
              }}
              className="px-3.5 py-2 rounded-lg border border-[#fb5b5b] text-[#fb5b5b] text-sm font-bold shrink-0"
            >
              Random
            </button>
            {[1, 5, 10, 20, 50, 100].map((m) => (
              <button
                key={m}
                onClick={() => setMultChip(m)}
                className={`px-3 py-2 rounded-lg text-sm font-bold shrink-0 ${
                  multChip === m ? 'bg-[#18b660] text-white' : 'bg-[#f7f8ff] text-[#768096]'
                }`}
              >
                X{m}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 rounded-full overflow-hidden shadow">
            <button onClick={() => openSlip('size', 'big', 'Big', 'bg-[#ffa82e]')} className="py-3.5 bg-[#ffa82e] text-white font-bold text-base">
              Big
            </button>
            <button onClick={() => openSlip('size', 'small', 'Small', 'bg-[#6da7f4]')} className="py-3.5 bg-[#6da7f4] text-white font-bold text-base">
              Small
            </button>
          </div>
        </div>

        {/* Active Bets */}
        {activeBets.length > 0 && (
          <div className="card-91 p-3 border-l-4 border-[#18b660]">
            <div className="text-[11px] font-bold text-[#1e2637] mb-1.5">Active Bets ({roundCode})</div>
            <div className="flex flex-wrap gap-1.5">
              {activeBets.map((b, i) => (
                <span key={i} className="px-2.5 py-1 rounded-full bg-[#f7f8ff] border border-slate-200 text-[11px] font-bold text-[#1e2637]">
                  {b.betType === 'number' ? `#${b.value}` : String(b.value).toUpperCase()} — ₹{b.amount}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* History Tabs */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'game', label: 'Game history' },
            { id: 'chart', label: 'Chart' },
            { id: 'my', label: 'My history' }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setHistoryTab(t.id)}
              className={`py-3 rounded-xl text-sm font-bold transition ${
                historyTab === t.id ? 'coral-gradient text-white shadow' : 'bg-white text-[#768096]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* History Content */}
        <div className="card-91 overflow-hidden">
          {historyTab === 'game' && (
            <div>
              <table className="w-full text-sm text-center">
                <thead className="bg-[#f95959] text-white">
                  <tr>
                    <th className="py-3">Period</th>
                    <th className="py-3">Number</th>
                    <th className="py-3">Big Small</th>
                    <th className="py-3">Color</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageRows.length === 0 ? (
                    <tr><td colSpan={4} className="py-6 text-[#768096]">Loading periods...</td></tr>
                  ) : (
                    pageRows.map((r, i) => {
                      const num = r.result.number;
                      const numCls =
                        num === 0
                          ? 'mixedColor0'
                          : num === 5
                          ? 'mixedColor5'
                          : num % 2 === 1
                          ? 'text-[#18b660]'
                          : 'text-[#fb5b5b]';
                      return (
                        <tr key={r.round_code || i} className="bg-white">
                          <td className="py-3 font-mono text-xs sm:text-sm font-semibold text-[#1e2637]">{r.round_code}</td>
                          <td className={`py-3 font-black text-lg ${numCls}`}>{num}</td>
                          <td className="py-3 font-bold text-[#1e2637]">{num >= 5 ? 'Big' : 'Small'}</td>
                          <td className="py-3">
                            <div className="flex justify-center gap-1.5">
                              {r.result.colors.map((c) => (
                                <span
                                  key={c}
                                  className={`w-3.5 h-3.5 rounded-full ${
                                    c === 'green' ? 'bg-[#18b660]' : c === 'red' ? 'bg-[#fb5b5b]' : 'bg-[#b658fe]'
                                  }`}
                                />
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>

              <div className="p-3.5 bg-white border-t border-slate-100 flex items-center justify-center gap-6 text-sm">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="w-9 h-9 rounded-lg bg-[#f6f6f6] text-[#768096] font-bold disabled:opacity-40"
                >
                  &lt;
                </button>
                <span className="font-bold text-[#1e2637]">
                  {page}/{totalPages}
                </span>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="w-9 h-9 rounded-lg bg-[#f95959] text-white font-bold disabled:opacity-40"
                >
                  &gt;
                </button>
              </div>
            </div>
          )}

          {historyTab === 'chart' && (
            <div className="p-3 space-y-3 text-xs">
              <div className="font-bold text-[#1e2637]">Statistic (last {recent.length} Periods)</div>
              <div className="grid grid-cols-11 gap-1 text-center text-[10px] items-center">
                <span className="text-left font-bold text-[#768096]">Num</span>
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <span key={n} className="font-black text-[#1e2637]">{n}</span>
                ))}
                <span className="text-left text-[#768096]">Missing</span>
                {digitMissing.map((m, i) => (
                  <span key={i} className="text-[#768096]">{m}</span>
                ))}
                <span className="text-left text-[#768096]">Freq</span>
                {digitFreq.map((f, i) => (
                  <span key={i} className="font-bold text-[#f95959]">{f}</span>
                ))}
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                {recent.slice(0, 10).map((r, i) => (
                  <div key={i} className="flex items-center justify-between py-1">
                    <span className="font-mono text-[11px] text-[#768096]">{r.round_code}</span>
                    <div className="flex gap-1">
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                        <span
                          key={n}
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                            r.result.number === n
                              ? n % 2 === 1 ? 'bg-[#18b660] text-white' : 'bg-[#fb5b5b] text-white'
                              : 'text-slate-300 border border-slate-200'
                          }`}
                        >
                          {n}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {historyTab === 'my' && (
            <div className="divide-y divide-slate-100">
              {myBets.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#768096]">No Win Go bets placed yet</div>
              ) : (
                myBets.slice(0, 15).map((b) => (
                  <div key={b.id} className="p-3 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-mono font-bold text-[#1e2637]">{b.round_code}</div>
                      <div className="text-[#768096]">Stake: ₹{b.bet_amount}</div>
                    </div>
                    <div className="text-right">
                      <span className={`font-bold ${b.status === 'won' ? 'text-[#18b660]' : 'text-[#fb5b5b]'}`}>
                        {b.status === 'won' ? `+₹${b.payout}` : `-₹${b.bet_amount}`}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Floating Customer Service */}
      <button
        onClick={() => addToast('Customer Service', '24/7 Win Go Support is online!', 'info')}
        className="fixed bottom-10 right-3 z-40 w-12 h-12 rounded-full shadow-xl overflow-hidden bg-white border border-rose-100"
        title="Customer Service"
      >
        <img src="https://91appte.com/assets/png/icon_sevice-9f0c8455.webp" alt="Support" className="w-full h-full object-cover" />
      </button>

      {/* Bottom Sheet Bet Slip */}
      {slip && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50">
          <div className="w-full max-w-[400px] bg-white rounded-t-2xl overflow-hidden shadow-2xl">
            <div className={`${slip.colorClass} text-white p-4 text-center relative`}>
              <button onClick={() => setSlip(null)} className="absolute right-3 top-3 text-white/80"><X className="w-5 h-5" /></button>
              <div className="font-bold text-base">Win Go {variant}</div>
              <div className="mt-2 bg-white text-[#1e2637] text-xs font-bold py-1.5 px-6 rounded-lg inline-block">
                Select {slip.label}
              </div>
            </div>

            <div className="p-4 space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#1e2637]">Balance</span>
                <div className="flex gap-2">
                  {[1, 10, 100, 1000].map((v) => (
                    <button
                      key={v}
                      onClick={() => setBaseBalance(v)}
                      className={`px-3 py-1 rounded text-xs font-bold ${
                        baseBalance === v ? `${slip.colorClass} text-white` : 'bg-[#f7f8ff] text-[#1e2637]'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#1e2637]">Quantity</span>
                <div className="flex items-center gap-2">
                  <button onClick={() => setQuantity(Math.max(1, quantity - 1))} className={`w-7 h-7 rounded ${slip.colorClass} text-white font-bold`}>-</button>
                  <input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                    className="w-16 text-center py-1 bg-[#f7f8ff] rounded font-bold text-[#1e2637]"
                  />
                  <button onClick={() => setQuantity(quantity + 1)} className={`w-7 h-7 rounded ${slip.colorClass} text-white font-bold`}>+</button>
                </div>
              </div>

              <div className="flex justify-end gap-1.5">
                {[1, 5, 10, 20, 50, 100].map((m) => (
                  <button
                    key={m}
                    onClick={() => setQuantity(m)}
                    className={`px-2.5 py-1 rounded text-xs font-bold ${
                      quantity === m ? `${slip.colorClass} text-white` : 'bg-[#f7f8ff] text-[#1e2637]'
                    }`}
                  >
                    X{m}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs text-[#768096]">
                <input type="checkbox" checked={agreeRules} onChange={(e) => setAgreeRules(e.target.checked)} className="accent-[#f95959]" />
                <span>I agree <b className="text-[#f95959]">《Pre-sale rules》</b></span>
              </label>
            </div>

            <div className="grid grid-cols-3 text-sm font-bold">
              <button onClick={() => setSlip(null)} className="py-3.5 bg-slate-100 text-[#768096]">Cancel</button>
              <button
                disabled={placing || !agreeRules}
                onClick={confirmBet}
                className={`col-span-2 py-3.5 ${slip.colorClass} text-white disabled:opacity-50`}
              >
                {placing ? 'Placing...' : `Total amount ₹${(baseBalance * quantity).toFixed(2)}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exact Win / Loss Popup (missningBg / missningLBg) */}
      {settledModal && (() => {
        const isWon = settledModal.status === 'won';
        const num = Number(settledModal.result?.number ?? 0);
        const colors = settledModal.result?.colors || [];
        const colorLabel = colors.map((c) => c[0].toUpperCase() + c.slice(1)).join('+');
        const pillBg =
          num === 0
            ? 'bg-gradient-to-r from-[#fb5b5b] to-[#9b51e0]'
            : num === 5
            ? 'bg-gradient-to-r from-[#18b660] to-[#9b51e0]'
            : colors.includes('green')
            ? 'bg-[#18b660]'
            : 'bg-[#fb5b5b]';
        return (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <div className="flex flex-col items-center">
              <div
                className="w-[295px] h-[420px] bg-contain bg-no-repeat bg-center relative flex flex-col items-center text-center"
                style={{
                  backgroundImage: `url(${
                    isWon
                      ? 'https://91appte.com/assets/png/missningBg-c1f02bcd.webp'
                      : 'https://91appte.com/assets/png/missningLBg-ca049a47.webp'
                  })`
                }}
              >
                <div className="pt-[118px] text-white font-bold text-[22px] tracking-wide">
                  {isWon ? 'Congratulations' : 'Sorry'}
                </div>

                <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-white">
                  <span>Lottery results</span>
                  <span className={`px-2 py-[2px] rounded-[4px] border border-white/60 font-medium ${pillBg}`}>
                    {colorLabel || (num % 2 === 1 ? 'Green' : 'Red')}
                  </span>
                  <span className={`w-[22px] h-[22px] rounded-full border border-white/80 font-bold flex items-center justify-center ${pillBg}`}>
                    {num}
                  </span>
                  <span className={`px-2 py-[2px] rounded-[4px] border border-white/60 font-medium ${pillBg}`}>
                    {num >= 5 ? 'Big' : 'Small'}
                  </span>
                </div>

                <div className="mt-[42px] w-[210px] space-y-1">
                  {isWon ? (
                    <>
                      <div className="text-[13px] font-bold text-[#fb5b5b]">Bonus</div>
                      <div className="text-[22px] font-black text-[#fb5b5b] leading-tight">
                        ₹{Number(settledModal.payout || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </>
                  ) : (
                    <div className="text-[20px] font-black text-[#768096] py-2">Lose</div>
                  )}
                  <div className="text-[10.5px] text-[#768096] pt-0.5">
                    Period:{settledModal.variant} {settledModal.roundCode}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setAutoClose((v) => !v)}
                  className="absolute bottom-[22px] left-[28px] flex items-center gap-2 text-white text-[12px]"
                >
                  <span className="w-4 h-4 rounded-full border border-white/85 flex items-center justify-center text-[10px]">
                    {autoClose ? '✓' : ''}
                  </span>
                  <span>3 seconds auto close</span>
                </button>
              </div>
              <button onClick={() => setSettledModal(null)} className="mt-2">
                <img src="https://91appte.com/assets/png/close-84ce5e6a.webp" alt="Close" className="w-8 h-8 object-contain" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* How to Play Modal */}
      {showHowToPlay && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl overflow-hidden shadow-2xl">
            <div className="coral-gradient text-white py-3 text-center font-bold text-base">How to play</div>
            <div className="p-4 text-xs text-[#1e2637] space-y-2 max-h-[60vh] overflow-y-auto leading-relaxed">
              <p>30s / 1 minute / 3 minutes / 5 minutes 1 issue, last 3 seconds locked before draw.</p>
              <p>1. <b>Select Green</b>: 1,3,7,9 pays 2x; 5 pays 1.5x.</p>
              <p>2. <b>Select Red</b>: 2,4,6,8 pays 2x; 0 pays 1.5x.</p>
              <p>3. <b>Select Violet</b>: 0 or 5 pays 4.5x.</p>
              <p>4. <b>Select Number</b>: Exact match 0–9 pays 9x.</p>
              <p>5. <b>Select Big</b> (5–9) or <b>Small</b> (0–4): pays 2x.</p>
            </div>
            <div className="p-3 text-center border-t border-slate-100">
              <button onClick={() => setShowHowToPlay(false)} className="px-10 py-2 rounded-full coral-gradient text-white font-bold text-xs">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
