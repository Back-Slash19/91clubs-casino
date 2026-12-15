import React, { useEffect, useRef, useState } from 'react';
import {
  Home,
  Gift,
  Users,
  User as UserIcon,
  Volume2,
  Mail,
  RefreshCw,
  Download,
  ChevronLeft,
  ChevronRight,
  Crown,
  Copy,
  Bell,
  History,
  Settings,
  Headset,
  LogOut,
  ShieldCheck,
  Sparkles,
  Disc,
  ArrowUpFromLine,
  ArrowDownToLine
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import Wallet91View from '../components/Wallet91View';
import AccountSubPages from '../components/AccountSubPages';
import WinGoGame from '../components/games/WinGoGame';
import K3Game from '../components/games/K3Game';
import FiveDGame from '../components/games/FiveDGame';
import TrxWinGoGame from '../components/games/TrxWinGoGame';
import MotoRaceGame from '../components/games/MotoRaceGame';
import CrashGame from '../components/games/CrashGame';
import MinesGame from '../components/games/MinesGame';
import DiceGame from '../components/games/DiceGame';
import WheelGame from '../components/games/WheelGame';
import RouletteGame from '../components/games/RouletteGame';

const BANNERS = [
  'https://91appte.com/apiimages/BDGWin/banner/banner1.jpg',
  'https://91appte.com/apiimages/BDGWin/banner/banner2.jpg',
  'https://91appte.com/apiimages/BDGWin/banner/banner3.png',
  'https://91appte.com/apiimages/BDGWin/banner/banner5.jpg',
  'https://91appte.com/apiimages/BDGWin/banner/banner6.png',
  'https://91appte.com/apiimages/BDGWin/banner/banner7.jpg',
  'https://91appte.com/apiimages/BDGWin/banner/banner8.jpg'
];

const RECOMMENDED_GAMES = [
  { key: 'crash', name: 'Aviator', img: 'https://91appte.com/img/BDGWin/gamelogo/TB_Chess/800.png' },
  { key: 'mines', name: 'Mines Pro', img: 'https://91appte.com/img/BDGWin/gamelogo/TB_Chess/811.png' },
  { key: 'dice', name: 'Keno 80', img: 'https://91appte.com/img/BDGWin/gamelogo/TB_Chess/900.png' },
  { key: 'wheel', name: 'Cricket', img: 'https://91appte.com/img/BDGWin/gamelogo/TB_Chess/810.png' },
  { key: 'crash', name: 'Aviator 1M', img: 'https://91appte.com/img/BDGWin/gamelogo/TB_Chess/801.png' },
  { key: 'crash', name: 'Spribe Aviator', img: 'https://91appte.com/img/BDGWin/gamelogo/SPRIBE/22001.png' },
  { key: 'roulette', name: 'Dice', img: 'https://91appte.com/img/BDGWin/gamelogo/SPRIBE/22002.png' },
  { key: 'wheel', name: 'Money Coming', img: 'https://91appte.com/img/BDGWin/gamelogo/JILI/51.png' },
  { key: 'mines', name: 'Fortune Gems', img: 'https://91appte.com/img/BDGWin/gamelogo/JILI/223.png' }
];

const LOTTERY_GAMES = [
  { key: 'color_prediction', name: 'Win Go', img: 'https://ossimg.91admin123admin.com/91club/lotterycategory/lotterycategory_202502101011154e3a.png' },
  { key: 'k3', name: 'K3', img: 'https://ossimg.91admin123admin.com/91club/lotterycategory/lotterycategory_20250210101053ntrf.png' },
  { key: '5d', name: '5D', img: 'https://ossimg.91admin123admin.com/91club/lotterycategory/lotterycategory_20250210101042iwui.png' },
  { key: 'trx_wingo', name: 'TRX Win Go', img: 'https://ossimg.91admin123admin.com/91club/lotterycategory/lotterycategory_20250210101104jtse.png' },
  { key: 'motorace', name: 'MotoRace', img: 'https://91appte.com/apiimages/BDGWin/lotterycategory/lotterycategory_202505160400383npi.png' }
];

const MINI_GAMES = [
  { key: 'crash', img: 'https://91appte.com/img/BDGWin/gamelogo/TB_Chess/800.png' },
  { key: 'crash', img: 'https://91appte.com/img/BDGWin/gamelogo/SPRIBE/22001.png' },
  { key: 'mines', img: 'https://91appte.com/img/BDGWin/gamelogo/TB_Chess/811.png' },
  { key: 'dice', img: 'https://91appte.com/img/BDGWin/gamelogo/TB_Chess/900.png' },
  { key: 'wheel', img: 'https://91appte.com/img/BDGWin/gamelogo/TB_Chess/810.png' },
  { key: 'crash', img: 'https://91appte.com/img/BDGWin/gamelogo/TB_Chess/801.png' }
];

const SLOTS_VENDORS = [
  'https://ossimg.dogeclubimage.com/dogeclub/vendorlogo/vendorlogo_202501081245369d3b.png',
  'https://ossimg.dogeclubimage.com/dogeclub/vendorlogo/vendorlogo_20250108124612oty7.png',
  'https://ossimg.dogeclubimage.com/dogeclub/vendorlogo/vendorlogo_202501081245084ylq.png',
  'https://ossimg.dogeclubimage.com/dogeclub/vendorlogo/vendorlogo_20250108124204goie.png',
  'https://ossimg.dogeclubimage.com/dogeclub/vendorlogo/vendorlogo_20250108124227a11m.png',
  'https://ossimg.dogeclubimage.com/dogeclub/vendorlogo/vendorlogo_20250108124137amdw.png'
];

const FISHING_GAMES = [
  'https://91appte.com/img/BDGWin/gamelogo/JILI/1.png',
  'https://91appte.com/img/BDGWin/gamelogo/JILI/119.png',
  'https://91appte.com/img/BDGWin/gamelogo/JILI/20.png',
  'https://91appte.com/img/BDGWin/gamelogo/JDB/7001.png',
  'https://91appte.com/img/BDGWin/gamelogo/JDB/7002.png',
  'https://91appte.com/img/BDGWin/gamelogo/CQ9/AB3.png'
];

const CASINO_VENDORS = [
  'https://91appte.com/img/BDGWin/vendorlogo/vendorlogo_20240814164556aebw.png',
  'https://91appte.com/img/BDGWin/vendorlogo/vendorlogo_202408141645094l9r.png',
  'https://91appte.com/img/BDGWin/vendorlogo/vendorlogo_20240814164454cjxs.png'
];

const SPORTS_VENDORS = [
  'https://ossimg.dogeclubimage.com/dogeclub/vendorlogo/vendorlogo_202501081520597t7x.png',
  'https://ossimg.dogeclubimage.com/dogeclub/vendorlogo/vendorlogo_20250108152121fwuv.png'
];

const SUPER_JACKPOT = [
  { name: 'Money Coming', mult: '25X', bonus: '₹50.00', img: 'https://91appte.com/img/BDGWin/gamelogo/JILI/51.png', key: 'wheel' },
  { name: 'Fortune Gems 2', mult: '20X', bonus: '₹250.00', img: 'https://91appte.com/img/BDGWin/gamelogo/JILI/223.png', key: 'mines' },
  { name: 'Boxing King', mult: '10.67X', bonus: '₹100.00', img: 'https://91appte.com/img/BDGWin/gamelogo/JILI/77.png', key: 'crash' }
];

const WINNING_FEED = [
  { game: 'WM Video', user: 'Mem***KEY', amount: '₹4,600.00' },
  { game: 'EVO Live', user: 'Mem***IBP', amount: '₹10,000.00' },
  { game: 'PG Slots', user: 'Luc***r12', amount: '₹750.00' },
  { game: 'Win Go', user: 'Mem***SUQ', amount: '₹3,600.00' }
];

const EARNINGS_CHART = [
  { rank: 1, name: 'RAJ***4X', amount: '₹479,346,411.18', avatar: 'https://91appte.com/assets/png/8-ea087ede.webp' },
  { rank: 2, name: 'P S***PUT', amount: '₹156,819,600.00', avatar: 'https://91appte.com/assets/png/6-7c7f5203.webp' },
  { rank: 3, name: 'SAB***DON', amount: '₹104,126,199.00', avatar: 'https://91appte.com/assets/png/12-ae12c679.webp' },
  { rank: 4, name: 'BHU***NGH', amount: '₹88,369,550.00', avatar: 'https://91appte.com/assets/png/9-6d772f2c.webp' },
  { rank: 5, name: 'RAJ***4X', amount: '₹75,252,500.00', avatar: 'https://91appte.com/assets/png/8-ea087ede.webp' },
  { rank: 6, name: 'P S***PUT', amount: '₹75,252,500.00', avatar: 'https://91appte.com/assets/png/6-7c7f5203.webp' },
  { rank: 7, name: 'P S***PUT', amount: '₹74,910,000.00', avatar: 'https://91appte.com/assets/png/6-7c7f5203.webp' }
];

const ACTIVITY_BANNERS = [
  { title: 'First Deposit Bonus', img: 'https://ossimg.jalwa-jalwa.com/91club/banner/Banner_20241129214232t5s2.png' },
  { title: 'Invitation Bonus', img: 'https://ossimg.jalwa-jalwa.com/91club/banner/Banner_20240902112453yokb.png' },
  { title: 'Partner Reward', img: 'https://ossimg.jalwa-jalwa.com/91club/banner/Banner_2025021717170756km.png' },
  { title: 'Lucky Spin', img: 'https://ossimg.jalwa-jalwa.com/91club/banner/Banner_20240517135547cyn8.jpg' },
  { title: 'Betting Rebate', img: 'https://ossimg.jalwa-jalwa.com/91club/banner/Banner_20240327152703xq8d.jpg' },
  { title: 'Real Time Rebate', img: 'https://ossimg.jalwa-jalwa.com/91club/banner/Banner_20240131164605jo9h.jpg' }
];

export default function UserDashboard({ onSwitchToAdmin }) {
  const { user, logout, socket, refreshUser, addToast } = useAuth();
  const [navTab, setNavTab] = useState('home');
  const [catTab, setCatTab] = useState('Lobby');
  const [bannerIdx, setBannerIdx] = useState(0);
  const [activeGame, setActiveGame] = useState(null);
  const [walletView, setWalletView] = useState(null);
  const [vipOpen, setVipOpen] = useState(false);
  const [configs, setConfigs] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [bets, setBets] = useState([]);
  const [showBetHistory, setShowBetHistory] = useState(false);

  // Deposit Bonus Popup, Security Alert & Gift/Promo Modal
  const [showDepositPopup, setShowDepositPopup] = useState(() => {
    const hiddenDate = localStorage.getItem('hide_deposit_popup_date');
    return hiddenDate !== new Date().toISOString().slice(0, 10);
  });
  const [noRemindToday, setNoRemindToday] = useState(false);
  const [showGiftModal, setShowGiftModal] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoHistory, setPromoHistory] = useState([]);
  const [redeeming, setRedeeming] = useState(false);
  const [showNotifCenter, setShowNotifCenter] = useState(false);
  const [accountSubPage, setAccountSubPage] = useState(null);
  const [referralData, setReferralData] = useState({
    inviteCode: '',
    totalReferrals: 0,
    approvedCount: 0,
    pendingCount: 0,
    totalCommissionEarned: 0,
    referrals: []
  });
  const [customRefCode, setCustomRefCode] = useState('');
  const [savingRefCode, setSavingRefCode] = useState(false);

  const isPopRef = useRef(false);
  const lastRouteRef = useRef('home||||false');

  useEffect(() => {
    window.history.replaceState(
      { navTab: 'home', activeGame: null, walletView: null, accountSubPage: null, vipOpen: false },
      ''
    );
    const onPop = (e) => {
      const st = e.state;
      if (!st || typeof st.navTab !== 'string') return;
      isPopRef.current = true;
      setNavTab(st.navTab);
      setActiveGame(st.activeGame || null);
      setWalletView(st.walletView || null);
      setAccountSubPage(st.accountSubPage || null);
      setVipOpen(Boolean(st.vipOpen));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const routeKey = `${navTab}|${activeGame || ''}|${walletView || ''}|${accountSubPage || ''}|${Boolean(vipOpen)}`;
    if (isPopRef.current) {
      isPopRef.current = false;
      lastRouteRef.current = routeKey;
      return;
    }
    if (routeKey !== lastRouteRef.current) {
      lastRouteRef.current = routeKey;
      window.history.pushState(
        { navTab, activeGame, walletView, accountSubPage, vipOpen },
        ''
      );
    }
  }, [navTab, activeGame, walletView, accountSubPage, vipOpen]);

  const loadData = () => {
    apiFetch('/api/games/configs').then((d) => setConfigs(d.configs || [])).catch(console.error);
    apiFetch('/api/notifications').then((d) => setNotifications(d.notifications || [])).catch(console.error);
    apiFetch('/api/referrals/me')
      .then((d) => {
        setReferralData(d);
        setCustomRefCode(d.inviteCode || '');
      })
      .catch(console.error);
  };

  const saveCustomReferralCode = async (e) => {
    e.preventDefault();
    if (!customRefCode.trim()) return;
    setSavingRefCode(true);
    try {
      const res = await apiFetch('/api/referrals/code', {
        method: 'PUT',
        body: JSON.stringify({ code: customRefCode.trim() })
      });
      addToast('Referral ID Saved', res.message, 'success');
      setReferralData((prev) => ({ ...prev, inviteCode: res.inviteCode }));
      setCustomRefCode(res.inviteCode);
      refreshUser();
    } catch (err) {
      addToast('Error', err.message, 'warning');
    } finally {
      setSavingRefCode(false);
    }
  };

  useEffect(() => {
    loadData();
    const timer = setInterval(() => setBannerIdx((i) => (i + 1) % BANNERS.length), 4000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!socket) return;
    socket.on('games:config_updated', loadData);
    socket.on('user:notification', loadData);
    return () => {
      socket.off('games:config_updated', loadData);
      socket.off('user:notification', loadData);
    };
  }, [socket]);

  const openGame = (key) => {
    const cfg = configs.find((c) => c.game_key === key);
    if (cfg && !cfg.is_enabled) {
      return addToast('Disabled', `${cfg.display_name} is currently disabled by Admin`, 'warning');
    }
    setActiveGame(key);
  };

  const openBetHistory = async () => {
    const d = await apiFetch('/api/games/history').catch(() => ({ bets: [] }));
    setBets(d.bets || []);
    setAccountSubPage('bet_history');
  };

  const openGameStats = async () => {
    const d = await apiFetch('/api/games/history').catch(() => ({ bets: [] }));
    setBets(d.bets || []);
    setAccountSubPage('game_stats');
  };

  const openGiftModal = async () => {
    setAccountSubPage('gifts');
    const d = await apiFetch('/api/promo/history').catch(() => ({ redemptions: [] }));
    setPromoHistory(d.redemptions || []);
  };

  const redeemPromo = async (e) => {
    e.preventDefault();
    if (!promoCode.trim()) return;
    setRedeeming(true);
    try {
      const res = await apiFetch('/api/promo/redeem', {
        method: 'POST',
        body: JSON.stringify({ code: promoCode.trim() })
      });
      addToast('Gift Redeemed!', res.message, 'success');
      setPromoCode('');
      refreshUser();
      const d = await apiFetch('/api/promo/history').catch(() => ({ redemptions: [] }));
      setPromoHistory(d.redemptions || []);
    } catch (err) {
      addToast('Invalid Code', err.message, 'warning');
    } finally {
      setRedeeming(false);
    }
  };

  const closeDepositPopup = () => {
    if (noRemindToday) {
      localStorage.setItem('hide_deposit_popup_date', new Date().toISOString().slice(0, 10));
    }
    setShowDepositPopup(false);
  };

  const openNotifCenter = async () => {
    setAccountSubPage('notifications');
    await apiFetch('/api/notifications/read', { method: 'POST' }).catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  };

  useEffect(() => {
    const onOpenRecharge = () => {
      setActiveGame(null);
      setWalletView('deposit');
    };
    window.addEventListener('open-recharge-wallet', onOpenRecharge);
    return () => window.removeEventListener('open-recharge-wallet', onOpenRecharge);
  }, []);

  if (walletView) {
    return <Wallet91View initialSubView={walletView} onBack={() => setWalletView(null)} />;
  }
  if (activeGame === 'color_prediction') {
    return <WinGoGame onBack={() => setActiveGame(null)} onOpenWallet={(v) => { setActiveGame(null); setWalletView(v); }} />;
  }
  if (activeGame === 'k3') {
    return <K3Game onBack={() => setActiveGame(null)} onOpenWallet={(v) => { setActiveGame(null); setWalletView(v); }} />;
  }
  if (activeGame === '5d') {
    return <FiveDGame onBack={() => setActiveGame(null)} onOpenWallet={(v) => { setActiveGame(null); setWalletView(v); }} />;
  }
  if (activeGame === 'trx_wingo') {
    return <TrxWinGoGame onBack={() => setActiveGame(null)} onOpenWallet={(v) => { setActiveGame(null); setWalletView(v); }} />;
  }
  if (activeGame === 'motorace') {
    return <MotoRaceGame onBack={() => setActiveGame(null)} />;
  }
  if (activeGame === 'wheel') {
    const wheelCfg = configs.find((c) => c.game_key === 'wheel');
    return (
      <div className="app-shell pb-10 bg-[#f7f8ff] min-h-screen">
        <div
          className="text-white px-3 h-[46px] flex items-center justify-between sticky top-0 z-30"
          style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
        >
          <button onClick={() => setActiveGame(null)} className="w-10 flex items-center justify-start">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div className="text-[17px] font-normal">Wheel of fortune</div>
          <div className="w-10" />
        </div>
        <div className="p-3">
          <WheelGame segments={wheelCfg?.custom_params?.segments} />
        </div>
      </div>
    );
  }
  if (activeGame) {
    return (
      <div className="app-shell pb-10 bg-[#090d16] text-white">
        <div className="coral-gradient-v text-white px-4 py-3 flex items-center justify-between">
          <button onClick={() => setActiveGame(null)}><ChevronLeft className="w-6 h-6" /></button>
          <div className="font-bold text-base capitalize">{activeGame}</div>
          <div className="text-xs font-mono font-bold">₹{Number(user?.coins || 0).toFixed(2)}</div>
        </div>
        <div className="p-3">
          {activeGame === 'crash' && <CrashGame />}
          {activeGame === 'mines' && <MinesGame />}
          {activeGame === 'dice' && <DiceGame />}
          {activeGame === 'roulette' && <RouletteGame />}
        </div>
      </div>
    );
  }

  if (vipOpen || accountSubPage) {
    return (
      <AccountSubPages
        page={vipOpen ? 'vip' : accountSubPage}
        onBack={() => {
          setVipOpen(false);
          setAccountSubPage(null);
        }}
        bets={bets}
        notifications={notifications}
        promoCode={promoCode}
        setPromoCode={setPromoCode}
        handleRedeemPromo={redeemPromo}
        redeeming={redeeming}
        promoHistory={promoHistory}
      />
    );
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="app-shell pb-24 bg-[#f7f8ff]">
      {/* ====================================================================
          TAB 1: HOME LOBBY
         ==================================================================== */}
      {navTab === 'home' && (
        <>
          <header className="fixed top-0 left-1/2 -translate-x-1/2 w-full max-w-[400px] h-[49px] bg-white px-3 flex items-center justify-between z-40 shadow-[0_1px_6px_rgba(0,0,0,0.04)]">
            <img src="https://91appte.com/logo.png" alt="91CLUB" className="h-7 object-contain" />
            <div className="flex items-center gap-2">
              {user?.role === 'admin' && (
                <button
                  onClick={onSwitchToAdmin}
                  className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold flex items-center gap-1"
                >
                  <ShieldCheck className="w-3 h-3" /> Admin
                </button>
              )}
              <button onClick={() => addToast('91CLUB', 'Add to Desktop shortcut ready', 'info')} className="p-1.5 text-[#f95959]">
                <Download className="w-5 h-5" />
              </button>
            </div>
          </header>

          <div className="px-3 pt-[56px] space-y-3">
            {/* Flush Announcement Ticker */}
            <div className="px-1 py-1 flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#f95959] shrink-0" />
              <div className="flex-1 overflow-hidden text-[11px] text-[#1e2637]">
                <div className="animate-marquee">
                  Welcome to 91club! Use official UPI / Payment Links for instant recharge and enter your 12-digit UTR for fast approval.
                </div>
              </div>
              <button onClick={openNotifCenter} className="relative shrink-0 text-[#f95959]">
                <Mail className="w-4 h-4" />
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#fb5b5b]" />
              </button>
            </div>

            {/* Full-Bleed Hero Banner Carousel (No Dots Below) */}
            <div className="rounded-xl overflow-hidden shadow-sm">
              <img src={BANNERS[bannerIdx]} alt="91CLUB Banner" className="w-full aspect-[16/7] object-cover block" />
            </div>

            {/* Flush Quick Wallet & Full-Size Withdraw/Deposit SVG Buttons */}
            <div className="py-1 flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] text-[#768096] font-medium flex items-center gap-1">
                  <img src="/assets/icon-91-gold.svg" alt="" className="w-4 h-4 object-contain" />
                  <span>Wallet balance</span>
                </div>
                <div className="flex items-center gap-1.5 text-lg font-black text-[#1e2637] mt-0.5">
                  <span>₹{Number(user?.coins || 0).toFixed(2)}</span>
                  <button onClick={refreshUser}>
                    <img src="https://91appte.com/assets/png/refireshIcon-2bc1b49f.webp" alt="Refresh" className="w-4 h-4 object-contain" />
                  </button>
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setWalletView('withdraw')}
                  className="w-[73px] h-[43px] text-white font-black text-[12.5px] flex flex-col items-center justify-center bg-cover bg-no-repeat bg-center leading-tight"
                  style={{ backgroundImage: 'url(/assets/withdraw_btn.svg)' }}
                >
                  <img src="/assets/icon-91-up.svg" alt="" className="w-3.5 h-3.5 object-contain mb-0.5" />
                  <span>Withdraw</span>
                </button>
                <button
                  onClick={() => setWalletView('deposit')}
                  className="w-[73px] h-[43px] text-white font-black text-[12.5px] flex flex-col items-center justify-center bg-cover bg-no-repeat bg-center leading-tight"
                  style={{ backgroundImage: 'url(/assets/recharge_btn.svg)' }}
                >
                  <img src="/assets/icon-91-down.svg" alt="" className="w-3.5 h-3.5 object-contain mb-0.5" />
                  <span>Deposit</span>
                </button>
              </div>
            </div>

            {/* Wheel of Fortune & VIP Privileges (Exact 52.26px height, 8.53px radius, 12.8px gap, full SVG symbols) */}
            <div className="grid grid-cols-2 gap-[12.8px]">
              <button
                onClick={() => openGame('wheel')}
                className="h-[52.26px] w-full rounded-[8.53px] overflow-hidden p-0 border-0 shadow-[0_2px_8px_-2px_#fb4b8699]"
              >
                <img src="/assets/icon-91-turntable.svg" alt="Wheel of fortune" className="w-full h-full object-fill block" />
              </button>
              <button
                onClick={() => setVipOpen(true)}
                className="h-[52.26px] w-full rounded-[8.53px] overflow-hidden p-0 border-0 shadow-[0_2px_8px_-2px_#f135fb99]"
              >
                <img src="/assets/icon-91-vip.svg" alt="VIP privileges" className="w-full h-full object-fill block" />
              </button>
            </div>

            {/* Sticky Category Tabs (Exact Mini game 135x54 badge without duplicate text) */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-2 px-1 sticky top-[49px] z-20 bg-[#f1f2f5]">
              {[
                { id: 'Lobby', icon: 'https://91appte.com/assets/svg/lobby-01d712f8.svg', activeIcon: 'https://91appte.com/assets/svg/lobby_a-853a391c.svg' },
                { id: 'Mini game', isMiniBadge: true, icon: '/assets/miniGame.svg', activeIcon: '/assets/miniGame.svg' },
                { id: 'Slots', icon: 'https://91appte.com/assets/svg/slots-948e77a5.svg', activeIcon: 'https://91appte.com/assets/svg/slots_a-de9dd5ee.svg' },
                { id: 'Card', icon: 'https://91appte.com/assets/svg/card-360bf263.svg', activeIcon: 'https://91appte.com/assets/svg/card_a-1da2e03a.svg' },
                { id: 'Fishing', icon: 'https://91appte.com/assets/svg/fishing-0f617f3c.svg', activeIcon: 'https://91appte.com/assets/png/fishing_a-8b8f8c2c.webp' },
                { id: 'Casino', icon: 'https://91appte.com/assets/svg/casino-dc6311fa.svg', activeIcon: 'https://91appte.com/assets/png/casino_a-037fd34b.webp' },
                { id: 'Sports', icon: 'https://91appte.com/assets/svg/sports-f39c72c0.svg', activeIcon: 'https://91appte.com/assets/svg/sports_a-5313dd33.svg' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setCatTab(tab.id)}
                  className={`${tab.isMiniBadge ? 'w-[86px] justify-center px-1' : 'px-3 gap-1.5'} h-[38px] rounded-lg text-xs shrink-0 flex items-center transition ${
                    catTab === tab.id ? 'bg-white text-[#1e2637] font-black shadow-sm' : 'text-[#696f7a] font-semibold'
                  }`}
                >
                  {tab.isMiniBadge ? (
                    <img src={tab.icon} alt="Mini game" className="w-[68px] h-[25px] object-contain" />
                  ) : (
                    <>
                      <img src={catTab === tab.id ? tab.activeIcon : tab.icon} alt="" className="w-5 h-5 object-contain" />
                      <span>{tab.id}</span>
                    </>
                  )}
                </button>
              ))}
            </div>

            {/* Recommended Games (1-Row Horizontal Carousel) */}
            {(catTab === 'Lobby' || catTab === 'Mini game') && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-sm text-[#1e2637] flex items-center gap-1.5">
                    <img src="https://91appte.com/assets/svg/pop-bc4fd589.svg" alt="" className="w-5 h-5" />
                    <span>Recommended Games</span>
                  </h2>
                  <div className="flex gap-1">
                    <img src="https://91appte.com/assets/svg/a_l-bdcbc373.svg" alt="<" className="w-5 h-5" />
                    <img src="https://91appte.com/assets/svg/a_r-3ea0381d.svg" alt=">" className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex gap-2 overflow-x-auto no-scrollbar">
                  {RECOMMENDED_GAMES.map((g, i) => (
                    <button
                      key={i}
                      onClick={() => openGame(g.key)}
                      className="w-[31%] shrink-0 rounded-xl overflow-hidden hover:scale-[1.02] transition"
                    >
                      <img src={g.img} alt={g.name} className="w-full aspect-[3/4] object-cover block" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Lottery */}
            {catTab === 'Lobby' && (
              <div className="space-y-2">
                <div>
                  <h2 className="font-bold text-sm text-[#1e2637] flex items-center gap-1.5">
                    <img src="https://91appte.com/assets/svg/ball_8-075598b0.svg" alt="" className="w-5 h-5" />
                    <span>Lottery</span>
                  </h2>
                  <p className="text-[11px] text-[#768096]">The games are independently developed by our team, fun, fair, and safe</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {LOTTERY_GAMES.map((l) => (
                    <button key={l.key} onClick={() => openGame(l.key)} className="rounded-xl overflow-hidden hover:scale-[1.02] transition">
                      <img src={l.img} alt={l.name} className="w-full aspect-[17/10] object-cover block" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Mini Game (1-Row Horizontal Carousel) */}
            {(catTab === 'Lobby' || catTab === 'Mini game') && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-sm text-[#1e2637] flex items-center gap-1.5">
                    <img src="https://91appte.com/assets/svg/mini-4ae18c6b.svg" alt="" className="w-5 h-5" />
                    <span>Mini game</span>
                  </h2>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setCatTab('Mini game')} className="px-2 py-0.5 rounded-full bg-white text-[10px] text-[#768096] font-semibold">Detail</button>
                    <img src="https://91appte.com/assets/svg/a_l-bdcbc373.svg" alt="<" className="w-5 h-5" />
                    <img src="https://91appte.com/assets/svg/a_r-3ea0381d.svg" alt=">" className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex gap-2 overflow-x-auto no-scrollbar">
                  {MINI_GAMES.map((m, i) => (
                    <button key={i} onClick={() => openGame(m.key)} className="w-[31%] shrink-0 rounded-xl overflow-hidden">
                      <img src={m.img} alt="Mini Game" className="w-full aspect-[3/4] object-cover block" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Slots (1-Row 3:4 Portrait Carousel - No Cropping) */}
            {(catTab === 'Lobby' || catTab === 'Slots') && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-sm text-[#1e2637] flex items-center gap-1.5">
                    <img src="https://91appte.com/assets/svg/slots_a-de9dd5ee.svg" alt="" className="w-5 h-5" />
                    <span>Slots</span>
                  </h2>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setCatTab('Slots')} className="px-2 py-0.5 rounded-full bg-white text-[10px] text-[#768096] font-semibold">Detail</button>
                    <img src="https://91appte.com/assets/svg/a_l-bdcbc373.svg" alt="<" className="w-5 h-5" />
                    <img src="https://91appte.com/assets/svg/a_r-3ea0381d.svg" alt=">" className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex gap-2 overflow-x-auto no-scrollbar">
                  {SLOTS_VENDORS.map((img, i) => (
                    <button key={i} onClick={() => openGame('wheel')} className="w-[31%] shrink-0 rounded-xl overflow-hidden bg-white">
                      <img src={img} alt="Slots" className="w-full aspect-[3/4] object-contain block" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Rummy / Card (3:4 Portrait Cards - No Cropping) */}
            {(catTab === 'Lobby' || catTab === 'Card') && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-sm text-[#1e2637] flex items-center gap-1.5">
                    <img src="https://91appte.com/assets/svg/card_a-1da2e03a.svg" alt="" className="w-5 h-5" />
                    <span>Rummy</span>
                  </h2>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setCatTab('Card')} className="px-2 py-0.5 rounded-full bg-white text-[10px] text-[#768096] font-semibold">Detail</button>
                    <img src="https://91appte.com/assets/svg/a_l-bdcbc373.svg" alt="<" className="w-5 h-5" />
                    <img src="https://91appte.com/assets/svg/a_r-3ea0381d.svg" alt=">" className="w-5 h-5" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button onClick={() => openGame('dice')} className="rounded-xl overflow-hidden bg-white">
                    <img src="https://ossimg.dogeclubimage.com/dogeclub/vendorlogo/vendorlogo_202501081515049t7l.png" alt="365 Games" className="w-full aspect-[3/4] object-contain block" />
                  </button>
                  <button onClick={() => openGame('roulette')} className="rounded-xl overflow-hidden bg-white">
                    <img src="https://ossimg.dogeclubimage.com/dogeclub/vendorlogo/vendorlogo_202501081531413jgm.png" alt="V8 Poker" className="w-full aspect-[3/4] object-contain block" />
                  </button>
                </div>
              </div>
            )}

            {/* Fishing (1-Row Horizontal Carousel) */}
            {(catTab === 'Lobby' || catTab === 'Fishing') && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-sm text-[#1e2637] flex items-center gap-1.5">
                    <img src="https://91appte.com/assets/svg/fishing-0f617f3c.svg" alt="" className="w-5 h-5" />
                    <span>Fishing</span>
                  </h2>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setCatTab('Fishing')} className="px-2 py-0.5 rounded-full bg-white text-[10px] text-[#768096] font-semibold">Detail</button>
                    <img src="https://91appte.com/assets/svg/a_l-bdcbc373.svg" alt="<" className="w-5 h-5" />
                    <img src="https://91appte.com/assets/svg/a_r-3ea0381d.svg" alt=">" className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex gap-2 overflow-x-auto no-scrollbar">
                  {FISHING_GAMES.map((img, i) => (
                    <button key={i} onClick={() => openGame('mines')} className="w-[31%] shrink-0 rounded-xl overflow-hidden">
                      <img src={img} alt="Fishing" className="w-full aspect-[3/4] object-cover block" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Casino (1-Row Horizontal Carousel) */}
            {(catTab === 'Lobby' || catTab === 'Casino') && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-sm text-[#1e2637] flex items-center gap-1.5">
                    <img src="https://91appte.com/assets/svg/live-7d277a8c.svg" alt="" className="w-5 h-5" />
                    <span>Casino</span>
                  </h2>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setCatTab('Casino')} className="px-2 py-0.5 rounded-full bg-white text-[10px] text-[#768096] font-semibold">Detail</button>
                    <img src="https://91appte.com/assets/svg/a_l-bdcbc373.svg" alt="<" className="w-5 h-5" />
                    <img src="https://91appte.com/assets/svg/a_r-3ea0381d.svg" alt=">" className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex gap-2 overflow-x-auto no-scrollbar">
                  {CASINO_VENDORS.map((img, i) => (
                    <button key={i} onClick={() => openGame('roulette')} className="w-[31%] shrink-0 rounded-xl overflow-hidden">
                      <img src={img} alt="Casino" className="w-full aspect-[3/4] object-cover block" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Sports (3:4 Portrait Cards - No Cropping) */}
            {(catTab === 'Lobby' || catTab === 'Sports') && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-sm text-[#1e2637] flex items-center gap-1.5">
                    <img src="https://91appte.com/assets/svg/sports_a-5313dd33.svg" alt="" className="w-5 h-5" />
                    <span>Sports</span>
                  </h2>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setCatTab('Sports')} className="px-2 py-0.5 rounded-full bg-white text-[10px] text-[#768096] font-semibold">Detail</button>
                    <img src="https://91appte.com/assets/svg/a_l-bdcbc373.svg" alt="<" className="w-5 h-5" />
                    <img src="https://91appte.com/assets/svg/a_r-3ea0381d.svg" alt=">" className="w-5 h-5" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {SPORTS_VENDORS.map((img, i) => (
                    <button key={i} onClick={() => openGame('motorace')} className="rounded-xl overflow-hidden bg-white">
                      <img src={img} alt="Sports" className="w-full aspect-[3/4] object-contain block" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Super Jackpot */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm text-[#1e2637] flex items-center gap-1.5">
                  <img src="https://91appte.com/assets/svg/super-321d08ff.svg" alt="" className="w-5 h-5" />
                  <span>Super Jackpot</span>
                </h2>
                <img src="https://91appte.com/assets/svg/a_r-3ea0381d.svg" alt=">" className="w-5 h-5" />
              </div>
              <p className="text-[11px] text-[#768096]">
                When you win a super jackpot, you will receive additional rewards • Maximum bonus <span className="text-[#f95959] font-bold">₹500.00</span>
              </p>
              <div className="grid grid-cols-3 gap-2">
                {SUPER_JACKPOT.map((j, i) => (
                  <button key={i} onClick={() => openGame(j.key)} className="text-left bg-white rounded-xl overflow-hidden shadow-xs">
                    <div className="relative">
                      <span className="absolute top-0 left-0 jackpot-badge text-white text-[10px] font-black px-2 py-0.5 rounded-br-lg">
                        {j.mult}
                      </span>
                      <img src={j.img} alt={j.name} className="w-full aspect-[3/4] object-cover block" />
                    </div>
                    <div className="p-1.5">
                      <div className="text-[11px] font-bold text-[#1e2637] truncate">{j.name}</div>
                      <div className="text-[11px] font-black text-[#fb5755]">{j.bonus}</div>
                    </div>
                  </button>
                ))}
              </div>
              <button onClick={() => openGame('wheel')} className="w-full py-2.5 rounded-full coral-gradient text-white font-bold text-xs shadow">
                Look Super Jackpot
              </button>
            </div>

            {/* Winning Information (3-Col Table Header, No Avatars, Coral Amount) */}
            <div className="space-y-2">
              <h2 className="font-bold text-sm text-[#1e2637] flex items-center gap-1.5">
                <img src="https://91appte.com/assets/svg/pop-bc4fd589.svg" alt="" className="w-5 h-5" />
                <span>Winning information</span>
              </h2>
              <div className="card-91 overflow-hidden">
                <div className="grid grid-cols-3 px-3.5 py-2 bg-[#f7f8ff] text-[11px] font-semibold text-[#768096]">
                  <span>Game</span>
                  <span className="text-center">User</span>
                  <span className="text-right">Winning amount</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {WINNING_FEED.map((w, i) => (
                    <div key={i} className="grid grid-cols-3 items-center px-3.5 py-2.5 text-xs">
                      <span className="font-bold text-[#1e2637] truncate">{w.game}</span>
                      <span className="text-center text-[#768096]">{w.user}</span>
                      <span className="text-right font-black text-[#f95959]">{w.amount}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Today's Earnings Chart (Straddling Podium Avatars + Ranks 4-7) */}
            <div className="space-y-2">
              <h2 className="font-bold text-sm text-[#1e2637] flex items-center gap-1.5">
                <img src="https://91appte.com/assets/svg/super-321d08ff.svg" alt="" className="w-5 h-5" />
                <span>Today's earnings chart</span>
              </h2>
              <div className="card-91 p-3 pt-8 space-y-2">
                <div
                  className="grid grid-cols-3 gap-2 text-center items-end pt-10 pb-2 px-2 rounded-xl bg-cover bg-bottom relative"
                  style={{ backgroundImage: 'url(https://91appte.com/assets/svg/91-rank_bg-f3e6dccd.svg)' }}
                >
                  <div className="relative -mt-12 pb-1">
                    <img src={EARNINGS_CHART[1].avatar} alt="Rank 2" className="w-11 h-11 rounded-full mx-auto object-cover border-2 border-slate-300 shadow" />
                    <div className="text-[10px] font-bold text-[#1e2637] mt-5">{EARNINGS_CHART[1].name}</div>
                    <div className="text-[10px] font-black text-[#f95959]">{EARNINGS_CHART[1].amount}</div>
                  </div>
                  <div className="relative -mt-16 pb-2">
                    <img src="https://91appte.com/assets/svg/91-top1-7ad9614c.svg" alt="Crown" className="w-6 h-5 mx-auto -mb-2 rotate-12 relative z-10" />
                    <img src={EARNINGS_CHART[0].avatar} alt="Rank 1" className="w-13 h-13 rounded-full mx-auto object-cover border-2 border-amber-300 shadow" />
                    <div className="text-[11px] font-black text-[#1e2637] mt-6">{EARNINGS_CHART[0].name}</div>
                    <div className="text-[10px] font-black text-[#f95959]">{EARNINGS_CHART[0].amount}</div>
                  </div>
                  <div className="relative -mt-12 pb-1">
                    <img src={EARNINGS_CHART[2].avatar} alt="Rank 3" className="w-11 h-11 rounded-full mx-auto object-cover border-2 border-amber-600 shadow" />
                    <div className="text-[10px] font-bold text-[#1e2637] mt-5">{EARNINGS_CHART[2].name}</div>
                    <div className="text-[10px] font-black text-[#f95959]">{EARNINGS_CHART[2].amount}</div>
                  </div>
                </div>
                {EARNINGS_CHART.slice(3).map((r) => (
                  <div key={r.rank} className="flex items-center justify-between px-2 py-1.5 border-t border-slate-100 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#768096] w-4">{r.rank}</span>
                      <img src={r.avatar} alt={r.name} className="w-7 h-7 rounded-full object-cover" />
                      <span className="font-bold text-[#1e2637]">{r.name}</span>
                    </div>
                    <span className="font-black text-[#f95959]">{r.amount}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Exact 91CLUB Footer (+18 Circle Left, CS Right, Red Diamond Bullets) */}
            <div className="card-91 p-4 text-[11px] text-[#768096] space-y-1.5 leading-relaxed">
              <div className="flex items-center justify-between mb-2">
                <div className="w-11 h-11 rounded-full border-2 border-[#f95959] text-[#f95959] font-black text-sm flex items-center justify-center">
                  +18
                </div>
                <img src="https://91appte.com/assets/png/CStype3-7588d980.webp" alt="CS" className="w-9 h-9 object-contain" />
              </div>
              <p><span className="text-[#f95959] mr-1">♦</span>The platform advocates fairness, justice, and openness. We mainly operate fair lottery, blockchain games, live casinos, and slot machine games.</p>
              <p><span className="text-[#f95959] mr-1">♦</span>91club works with more than 10,000 online live game dealers and slot games, all of which are verified fair games.</p>
              <p><span className="text-[#f95959] mr-1">♦</span>91club supports fast deposit and withdrawal, and looks forward to your visit.</p>
              <p className="text-[#f95959] font-semibold"><span className="mr-1">♦</span>Gambling can be addictive, please play rationally.</p>
              <p className="text-[#f95959] font-semibold"><span className="mr-1">♦</span>91club only accepts customers above the age of 18.</p>
            </div>
          </div>

          {/* Floating Add to Desktop Pill Above Bottom Nav */}
          <button
            onClick={() => addToast('91CLUB', 'Add to Desktop shortcut ready', 'info')}
            className="fixed bottom-[70px] left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full coral-gradient text-white font-bold text-xs shadow-lg flex items-center gap-1.5"
          >
            <img src="https://91appte.com/assets/png/dc3.ico" alt="" className="w-4 h-4" />
            <span>Add to Desktop</span>
          </button>
        </>
      )}

      {/* ====================================================================
          TAB 2: ACTIVITY
         ==================================================================== */}
      {navTab === 'activity' && (
        <div>
          <div className="coral-gradient-v text-white p-5">
            <div className="flex justify-center">
              <img src="https://91appte.com/logo2.png" alt="91CLUB" className="h-7 object-contain" />
            </div>
            <div className="mt-4 flex items-center justify-between">
              <div>
                <div className="text-xs opacity-90">Today's bonus</div>
                <div className="text-2xl font-black">₹0.00</div>
              </div>
              <div className="text-right">
                <div className="text-xs opacity-90">Total bonus</div>
                <div className="text-2xl font-black">₹{Number(user?.joining_bonus_received || 0).toFixed(2)}</div>
              </div>
            </div>
          </div>
          <div className="p-4 space-y-3">
            {/* 4 Rounded Quick-Tiles (Exact 91CLUB Activity Icons) */}
            <div className="grid grid-cols-4 gap-2 text-center text-[11px] font-semibold text-[#1e2637]">
              <button onClick={() => setNavTab('promotion')} className="flex flex-col items-center gap-1">
                <img src="https://91appte.com/assets/png/invitationBonus-aa7acbd3.webp" alt="Invitation" className="w-11 h-11 object-contain" />
                <span>Invitation bonus</span>
              </button>
              <button onClick={() => setVipOpen(true)} className="flex flex-col items-center gap-1">
                <img src="https://91appte.com/assets/png/BettingRebate-17d35455.webp" alt="Rebate" className="w-11 h-11 object-contain" />
                <span>Betting rebate</span>
              </button>
              <button onClick={() => openGame('wheel')} className="flex flex-col items-center gap-1">
                <img src="https://91appte.com/assets/png/superJackpot-ecb648b4.webp" alt="Jackpot" className="w-11 h-11 object-contain" />
                <span>Super Jackpot</span>
              </button>
              <button onClick={() => setNavTab('turntable')} className="flex flex-col items-center gap-1">
                <img src="https://91appte.com/assets/png/invite_wheel-bb332472.webp" alt="Wheel" className="w-11 h-11 object-contain" />
                <span>Invite Wheel</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button onClick={openGiftModal} className="card-91 overflow-hidden text-left">
                <img src="https://91appte.com/assets/png/giftRedeem-bb2f7a92.webp" alt="Gifts" className="w-full h-auto object-contain bg-[#f7f8ff]" />
                <div className="p-3">
                  <div className="font-bold text-sm text-[#1e2637]">Gifts / Promo Code</div>
                  <div className="text-[11px] text-[#768096]">Enter the redemption code to receive gift rewards</div>
                </div>
              </button>
              <button onClick={() => setVipOpen(true)} className="card-91 overflow-hidden text-left">
                <img src="https://91appte.com/assets/png/signInBanner-ff4a210f.webp" alt="Attendance" className="w-full h-auto object-contain bg-[#f7f8ff]" />
                <div className="p-3">
                  <div className="font-bold text-sm text-[#1e2637]">Attendance bonus</div>
                  <div className="text-[11px] text-[#768096]">The more consecutive days you sign in, the higher the reward will be.</div>
                </div>
              </button>
            </div>
            {ACTIVITY_BANNERS.map((b, i) => (
              <div key={i} onClick={() => setWalletView('deposit')} className="card-91 overflow-hidden cursor-pointer">
                <img src={b.img} alt={b.title} className="w-full h-auto object-contain bg-[#f7f8ff]" />
                <div className="px-3.5 py-2.5 font-bold text-sm text-[#1e2637]">{b.title}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ====================================================================
          TAB 3: GET ₹500 (INVITE WHEEL - Exact 91CLUB Cash everyday layout)
         ==================================================================== */}
      {navTab === 'turntable' && (
        <div className="min-h-screen bg-[#f7f8ff] pb-24">
          {/* White Top Navbar */}
          <div className="bg-white text-[#1e2637] px-3 h-[46px] flex items-center justify-between sticky top-0 z-30">
            <button onClick={() => setNavTab('home')} className="w-12 flex items-center justify-start">
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="text-[17px] font-normal">Cash everyday</div>
            <button
              onClick={() => addToast('Rules', 'Invite friends and spin to reach ₹500.00 to cash out!', 'info')}
              className="w-12 text-right text-[13px] text-[#768096]"
            >
              Rules
            </button>
          </div>

          {/* Coral & Gold Hero Banner */}
          <div
            className="text-white px-4 pt-4 pb-6 relative overflow-hidden"
            style={{ background: 'linear-gradient(180deg, #ff5454 0%, #ff8b6e 100%)' }}
          >
            <img src="/assets/turn-gold.png" alt="" className="w-16 h-16 object-contain absolute -right-2 top-2 opacity-90 pointer-events-none" />
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-medium">
                Invite Wheel • Get ₹500
              </span>
              <span className="text-[11px] opacity-90">1x turnover to withdraw</span>
            </div>

            <div className="mt-3 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <img src="/assets/turn-money2.png" alt="" className="w-7 h-7 object-contain" />
                  <span className="text-[32px] font-black leading-none text-[#fff5b8]">₹495.00</span>
                </div>
                <div className="text-[12px] text-white/95 mt-1.5">
                  Only <span className="font-bold text-[#fff5b8]">₹5.00</span> left to get prize <span className="font-bold">₹500.00</span>
                </div>
              </div>
              <button
                onClick={() => addToast('Insufficient amount', 'Only ₹5.00 more to cash out ₹500.00!', 'warning')}
                className="px-4 py-1.5 rounded-full bg-gradient-to-b from-[#fff3b0] to-[#ffc947] text-[#a63d00] font-bold text-[13px] shadow"
              >
                Cash out
              </button>
            </div>

            {/* Golden Progress Bar */}
            <div className="mt-3">
              <div className="w-full h-2.5 rounded-full bg-black/20 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: '99%', background: 'linear-gradient(90deg, #fff5b8 0%, #ffc821 100%)' }}
                />
              </div>
            </div>

            {/* Wheel Stage */}
            <div className="relative flex items-center justify-center my-5">
              <img
                src="/assets/turn-select.png"
                alt=""
                className="w-10 h-12 object-contain absolute -top-3 z-20 pointer-events-none drop-shadow"
              />
              <div className="relative w-[265px] h-[265px] flex items-center justify-center">
                <div className="w-full h-full relative">
                  <img
                    src="/assets/turn-wheel.png"
                    alt="Invite Wheel"
                    className="w-full h-full object-contain block"
                  />
                  {['₹500', '₹0.5', '₹1', '₹100', '₹5', 'Thanks', '₹50', '₹10'].map((val, i) => (
                    <div
                      key={val}
                      className="absolute inset-0 flex items-start justify-center pt-[32px] pointer-events-none"
                      style={{ transform: `rotate(${i * 45}deg)` }}
                    >
                      <span className="px-1.5 py-0.5 rounded-full bg-black/45 text-[#fff7c2] text-[11px] font-black shadow-sm border border-white/25">
                        {val}
                      </span>
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => openGame('wheel')}
                  className="absolute inset-0 m-auto w-[76px] h-[76px] flex items-center justify-center z-10 hover:scale-105 active:scale-95 transition"
                >
                  <img src="/assets/turn-start-btn.png" alt="Spin" className="w-full h-full object-contain drop-shadow-lg" />
                </button>
              </div>
            </div>

            <button
              onClick={() => {
                navigator.clipboard?.writeText(user?.invite_code || '91CLUB');
                addToast('Copied', 'Invite link copied! Share with friends to get spins.', 'success');
              }}
              className="w-full h-[42px] rounded-full bg-gradient-to-b from-[#fff3b0] to-[#ffc947] text-[#a63d00] font-black text-[14px] shadow-md"
            >
              INVITE FRIENDS TO GET SPIN
            </button>
          </div>

          {/* My Invitation / Cash Out History Card */}
          <div className="p-3 space-y-3">
            <div className="bg-white rounded-[10px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
              <div className="grid grid-cols-2 border-b border-[#f2f3f5] text-[14px]">
                <div className="py-3 text-center text-[#f95959] font-medium relative">
                  My Invitation
                  <span className="absolute bottom-0 left-1/4 right-1/4 h-[2px] bg-[#f95959]" />
                </div>
                <div className="py-3 text-center text-[#768096]">Wheel Cash Out History</div>
              </div>
              <div className="py-8 flex flex-col items-center justify-center text-[#969799] text-xs">
                <img src="/assets/icon-empty.svg" alt="" className="w-32 h-32 object-contain" />
                <span className="-mt-2">No data</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          TAB 4: PROMOTION (AGENCY)
         ==================================================================== */}
      {navTab === 'promotion' && (
        <div>
          <div className="bg-white py-3 text-center font-bold text-base text-[#1e2637]">Agency</div>
          <div
            className="text-white p-6 text-center bg-cover bg-center"
            style={{ backgroundImage: 'url(https://91appte.com/assets/png/promotionbg-1203267e.webp), linear-gradient(180deg, #f95959 0%, #ff9a8e 100%)' }}
          >
            <div className="text-3xl font-black">₹{Number(referralData.totalCommissionEarned || 0).toFixed(2)}</div>
            <div className="inline-block bg-white text-[#f95959] text-xs font-bold px-3 py-1 rounded-full mt-2">
              Total Referral Commission
            </div>
            <div className="text-xs opacity-90 mt-2">Share your Referral ID — Admin approves &amp; credits rewards</div>
          </div>
          <div className="p-4 space-y-4">
            <div className="card-91 p-4 grid grid-cols-2 divide-x divide-slate-100 text-center text-xs">
              <div className="space-y-1.5 pr-2">
                <div className="font-bold text-[#1e2637] mb-2">Direct subordinates</div>
                <div className="text-base font-black text-[#1e2637]">{referralData.totalReferrals}</div>
                <div className="text-[#768096]">number of register</div>
                <div className="text-base font-black text-[#18b660] pt-1">{referralData.approvedCount}</div>
                <div className="text-[#768096]">Successful referrals</div>
                <div className="text-base font-black text-[#ff9c19] pt-1">{referralData.pendingCount}</div>
                <div className="text-[#768096]">Pending approval</div>
              </div>
              <div className="space-y-1.5 pl-2">
                <div className="font-bold text-[#1e2637] mb-2">Referral Earnings</div>
                <div className="text-base font-black text-[#18b660]">₹{Number(referralData.totalCommissionEarned || 0).toFixed(2)}</div>
                <div className="text-[#768096]">Total approved bonus</div>
                <div className="text-base font-black text-[#1e2637] pt-1">
                  {referralData.referrals.filter((r) => Number(r.referred_total_deposited || 0) > 0).length}
                </div>
                <div className="text-[#768096]">Deposited referrals</div>
                <div className="text-base font-black text-[#f95959] pt-1">{referralData.inviteCode || user?.invite_code || '—'}</div>
                <div className="text-[#768096]">Your Referral ID</div>
              </div>
            </div>

            {/* Create Custom Referral ID Card */}
            <form onSubmit={saveCustomReferralCode} className="card-91 p-4 space-y-2.5">
              <div className="font-bold text-sm text-[#1e2637]">Create Your Specific Referral ID</div>
              <div className="text-[11px] text-[#768096]">Set a custom 4–16 character code (letters, numbers, underscore) for players to enter at registration.</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customRefCode}
                  onChange={(e) => setCustomRefCode(e.target.value.toUpperCase())}
                  placeholder="e.g. SHIVANSH91"
                  maxLength={16}
                  className="flex-1 px-3.5 h-[38px] rounded-full bg-[#f7f8ff] border border-slate-200 text-xs font-mono font-bold text-[#1e2637] outline-none"
                />
                <button
                  type="submit"
                  disabled={savingRefCode}
                  className="px-4 h-[38px] rounded-full coral-gradient text-white text-xs font-bold shrink-0 disabled:opacity-60"
                >
                  {savingRefCode ? 'Saving...' : 'Save ID'}
                </button>
              </div>
            </form>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  const code = referralData.inviteCode || user?.invite_code || '91CLUB';
                  navigator.clipboard?.writeText(code);
                  addToast('Copied', `Referral ID ${code} copied!`, 'success');
                }}
                className="py-3 rounded-full coral-gradient text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow"
              >
                <Copy className="w-3.5 h-3.5" /> Copy ID ({referralData.inviteCode || user?.invite_code || '91CLUB'})
              </button>
              <button
                onClick={() => {
                  const code = referralData.inviteCode || user?.invite_code || '91CLUB';
                  const url = `${window.location.origin}/?ref=${code}`;
                  navigator.clipboard?.writeText(url);
                  addToast('Copied', 'Invite link copied!', 'success');
                }}
                className="py-3 rounded-full bg-white border border-[#f95959] text-[#f95959] font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Invite Link
              </button>
            </div>

            {/* Successful & Pending Referrals List */}
            <div className="card-91 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-[#1e2637]">My Referrals ({referralData.referrals.length})</span>
                <span className="text-[11px] font-bold text-[#18b660]">{referralData.approvedCount} Succeeded</span>
              </div>
              {referralData.referrals.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#768096]">
                  No referrals yet. Share your Referral ID above!
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {referralData.referrals.map((r) => (
                    <div key={r.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold text-[#1e2637]">
                          {r.referred_username} {r.referred_phone ? `(${r.referred_phone})` : ''}
                        </div>
                        <div className="text-[10px] text-[#768096]">
                          Code: {r.referral_code} • Deposited: ₹{Number(r.referred_total_deposited || 0).toFixed(0)}
                        </div>
                      </div>
                      <div className="text-right">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            r.status === 'approved'
                              ? 'bg-emerald-50 text-[#18b660]'
                              : r.status === 'rejected'
                              ? 'bg-rose-50 text-[#fb5b5b]'
                              : 'bg-amber-50 text-[#ff9c19]'
                          }`}
                        >
                          {r.status === 'approved' ? 'Succeeded' : r.status}
                        </span>
                        <div className="text-[11px] font-bold text-[#1e2637] mt-0.5">+₹{Number(r.bonus_coins || 0)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card-91 divide-y divide-slate-100 text-sm">
              {[
                { label: 'Subordinate data', msg: 'No subordinate data yet' },
                { label: 'Commission detail', msg: 'Commission settles daily at 01:00 AM' },
                { label: 'Invitation rules', msg: 'Invite friends using your code to earn tiered betting rebates & deposit commissions!' },
                { label: 'Agent line customer service', msg: 'Agent support is online 24/7' },
                { label: 'Rebate ratio', msg: 'Lottery: 0.6% | Slots: 0.8% | Casino: 0.5%' }
              ].map((item) => (
                <button
                  key={item.label}
                  onClick={() => addToast(item.label, item.msg, 'info')}
                  className="w-full p-3.5 flex items-center justify-between text-left hover:bg-slate-50"
                >
                  <span className="font-medium text-[#1e2637]">{item.label}</span>
                  <ChevronRight className="w-4 h-4 text-[#768096]" />
                </button>
              ))}
            </div>

            <div className="card-91 p-4 space-y-3">
              <div className="font-bold text-sm text-[#1e2637]">promotion data</div>
              <div className="grid grid-cols-2 gap-3 text-center text-xs">
                <div className="p-2.5 rounded-xl bg-[#f7f8ff]">
                  <div className="font-black text-base text-[#1e2637]">0</div>
                  <div className="text-[#768096]">This Week</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#f7f8ff]">
                  <div className="font-black text-base text-[#1e2637]">0</div>
                  <div className="text-[#768096]">Total commission</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#f7f8ff]">
                  <div className="font-black text-base text-[#1e2637]">0</div>
                  <div className="text-[#768096]">direct subordinate</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#f7f8ff]">
                  <div className="font-black text-base text-[#1e2637]">0</div>
                  <div className="text-[#768096]">Total number of subordinates in the team</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          TAB 5: ACCOUNT (#/main exact 91CLUB UI)
         ==================================================================== */}
      {navTab === 'account' && (
        <div>
          <div
            className="text-white px-4 pt-6 pb-[104px] rounded-b-[32px]"
            style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
          >
            <div className="flex items-center gap-3.5">
              <img
                src="https://91appte.com/assets/png/1-a6662edb.webp"
                alt="Avatar"
                className="w-[72px] h-[72px] rounded-full object-cover shrink-0"
              />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[16px] font-normal tracking-wide">{user?.username}</span>
                  <img
                    src="https://91appte.com/assets/png/0-78e1ab02.webp"
                    alt="VIP0"
                    className="w-[53px] h-[23px] object-contain"
                  />
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(String(user?.id ? 75180 + user.id : 75181));
                    addToast('Copied', 'UID copied to clipboard', 'info');
                  }}
                  className="inline-flex items-center gap-1.5 bg-[#feaa57] text-white text-[12px] font-normal px-2.5 py-[2px] rounded-full mt-1.5"
                >
                  <span>UID</span>
                  <span>|</span>
                  <span>{user?.id ? 75180 + user.id : 75181}</span>
                  <img src="/assets/icon-copy.svg" alt="" className="w-3.5 h-3.5 object-contain" />
                </button>
                <div className="text-[12px] text-white mt-1.5">Last login: {new Date().toISOString().slice(0, 19).replace('T', ' ')}</div>
              </div>
            </div>
          </div>

          <div className="px-3 -mt-[86px] space-y-3 pb-4">
            <div className="bg-white rounded-[11px] px-3.5 pt-3.5 pb-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
              <div className="pb-3 border-b border-[#f0f0f5]">
                <div className="text-[15px] text-[#768096]">Total balance</div>
                <div className="flex items-center gap-2 text-[19px] font-bold text-[#1e2637] mt-1">
                  <span>₹{Number(user?.coins || 0).toFixed(2)}</span>
                  <button onClick={refreshUser}>
                    <img src="/assets/icon-refreshBalance.svg" alt="Refresh" className="w-5 h-5 object-contain" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 pt-3.5 text-center text-[14px] font-normal text-[#1e2637]">
                <button onClick={() => setWalletView('wallet')} className="flex flex-col items-center gap-1.5">
                  <img src="/assets/icon-wallets.svg" alt="" className="w-[32px] h-[32px] object-contain" />
                  <span>Wallet</span>
                </button>
                <button onClick={() => setWalletView('deposit')} className="flex flex-col items-center gap-1.5">
                  <img src="/assets/icon-rechargeIcon.svg" alt="" className="w-[32px] h-[32px] object-contain" />
                  <span>Deposit</span>
                </button>
                <button onClick={() => setWalletView('withdraw')} className="flex flex-col items-center gap-1.5">
                  <img src="/assets/icon-widthdrawBlue.svg" alt="" className="w-[32px] h-[32px] object-contain" />
                  <span>Withdraw</span>
                </button>
                <button onClick={() => setVipOpen(true)} className="flex flex-col items-center gap-1.5">
                  <img src="/assets/icon-VipIcon.svg" alt="" className="w-[32px] h-[32px] object-contain" />
                  <span>VIP</span>
                </button>
              </div>
            </div>

            {/* 2x2 Action Grid */}
            <div className="grid grid-cols-2 gap-[10.5px]">
              <button onClick={openBetHistory} className="bg-white rounded-[5.5px] p-[10px] flex items-center gap-2.5 text-left shadow-[0_1px_6px_rgba(0,0,0,0.02)]">
                <img src="/assets/icon-betHistory.svg" alt="" className="w-[37px] h-[42px] object-contain shrink-0" />
                <div>
                  <div className="text-[15px] font-normal text-[#1e2637] leading-tight">Game History</div>
                  <div className="text-[12.5px] text-[#768096] leading-tight mt-0.5">My game history</div>
                </div>
              </button>
              <button onClick={() => setWalletView('history')} className="bg-white rounded-[5.5px] p-[10px] flex items-center gap-2.5 text-left shadow-[0_1px_6px_rgba(0,0,0,0.02)]">
                <img src="/assets/icon-tradeHistory.svg" alt="" className="w-[37px] h-[42px] object-contain shrink-0" />
                <div>
                  <div className="text-[15px] font-normal text-[#1e2637] leading-tight">Transaction</div>
                  <div className="text-[12.5px] text-[#768096] leading-tight mt-0.5">My transaction history</div>
                </div>
              </button>
              <button onClick={() => setWalletView('deposit_history')} className="bg-white rounded-[5.5px] p-[10px] flex items-center gap-2.5 text-left shadow-[0_1px_6px_rgba(0,0,0,0.02)]">
                <img src="/assets/icon-rechargeHistory.svg" alt="" className="w-[37px] h-[42px] object-contain shrink-0" />
                <div>
                  <div className="text-[15px] font-normal text-[#1e2637] leading-tight">Deposit</div>
                  <div className="text-[12.5px] text-[#768096] leading-tight mt-0.5">My deposit history</div>
                </div>
              </button>
              <button onClick={() => setWalletView('withdraw_history')} className="bg-white rounded-[5.5px] p-[10px] flex items-center gap-2.5 text-left shadow-[0_1px_6px_rgba(0,0,0,0.02)]">
                <img src="/assets/icon-myWithdrawHistory.svg" alt="" className="w-[37px] h-[42px] object-contain shrink-0" />
                <div>
                  <div className="text-[15px] font-normal text-[#1e2637] leading-tight">Withdraw</div>
                  <div className="text-[12.5px] text-[#768096] leading-tight mt-0.5">My withdraw history</div>
                </div>
              </button>
            </div>

            {user?.role === 'admin' && (
              <button
                onClick={onSwitchToAdmin}
                className="w-full py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm flex items-center justify-center gap-2 shadow"
              >
                <ShieldCheck className="w-5 h-5" /> Open Admin Control Panel
              </button>
            )}

            <div className="bg-white rounded-[11px] px-3 divide-y divide-[#f2f3f5] text-[15px] shadow-[0_1px_6px_rgba(0,0,0,0.02)]">
              <button onClick={openNotifCenter} className="w-full py-[13px] flex items-center justify-between text-left">
                <span className="flex items-center gap-2.5 text-[#1e2637]">
                  <img src="/assets/icon-notification.svg" alt="" className="w-[30px] h-[30px] object-contain" />
                  <span>Notification</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="px-2 h-[18px] rounded-full bg-[#fb5b5b] text-white text-[12px] flex items-center justify-center">
                    {unreadCount > 0 ? unreadCount : notifications.length}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#969799]" />
                </span>
              </button>
              <button onClick={openGiftModal} className="w-full py-[13px] flex items-center justify-between text-left">
                <span className="flex items-center gap-2.5 text-[#1e2637]">
                  <img src="/assets/icon-gifts.svg" alt="" className="w-[30px] h-[30px] object-contain" />
                  <span>Gifts</span>
                </span>
                <ChevronRight className="w-4 h-4 text-[#969799]" />
              </button>
              <button
                onClick={openGameStats}
                className="w-full py-[13px] flex items-center justify-between text-left"
              >
                <span className="flex items-center gap-2.5 text-[#1e2637]">
                  <img src="/assets/icon-statsIcon.svg" alt="" className="w-[30px] h-[30px] object-contain" />
                  <span>Game statistics</span>
                </span>
                <ChevronRight className="w-4 h-4 text-[#969799]" />
              </button>
              <button
                onClick={() => setAccountSubPage('language')}
                className="w-full py-[13px] flex items-center justify-between text-left"
              >
                <span className="flex items-center gap-2.5 text-[#1e2637]">
                  <img src="/assets/icon-language.svg" alt="" className="w-[30px] h-[30px] object-contain" />
                  <span>Language</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="text-[14px] text-[#1e2637]">English</span>
                  <ChevronRight className="w-4 h-4 text-[#969799]" />
                </span>
              </button>
            </div>

            {/* Service Center 3x2 Grid */}
            <div className="bg-white rounded-[11px] px-3 py-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
              <div className="text-[16px] font-normal text-[#1e2637] mb-5">Service center</div>
              <div className="grid grid-cols-3 gap-y-5 gap-x-3 text-center text-[13px] text-[#768096]">
                {[
                  { label: 'Settings', icon: '/assets/icon-settingCenter.svg', action: () => setAccountSubPage('settings') },
                  { label: 'Feedback', icon: '/assets/icon-feedback.svg', action: () => setAccountSubPage('feedback') },
                  { label: 'Announcement', icon: '/assets/icon-notificationCenter.svg', action: () => setAccountSubPage('announcement') },
                  { label: 'Customer Service', icon: '/assets/icon-serverTicket.svg', action: () => setAccountSubPage('customer_service') },
                  { label: "Beginner's Guide", icon: '/assets/icon-guide.svg', action: () => setAccountSubPage('guide') },
                  { label: 'About us', icon: '/assets/icon-about.svg', action: () => setAccountSubPage('about') }
                ].map((s) => (
                  <button
                    key={s.label}
                    onClick={s.action}
                    className="flex flex-col items-center gap-1.5 py-0.5 hover:text-[#f95959]"
                  >
                    <img src={s.icon} alt="" className="w-[32px] h-[32px] object-contain" />
                    <span className="leading-tight">{s.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 pb-2">
              <button
                onClick={logout}
                className="w-full h-[38px] rounded-full bg-[#f7f8ff] border border-[#f95959] text-[#f95959] text-[16px] font-normal flex items-center justify-center gap-2.5"
              >
                <img src="/assets/icon-logout.svg" alt="" className="w-[24px] h-[24px] object-contain" />
                <span>Log out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Right-Hand Side Floating Options (Bonus/Wheels on Home; Customer Service on all tabs — no Deposit/Withdraw buttons) */}
      <div className="fixed bottom-20 right-3 z-40 flex flex-col items-center gap-2">
        {navTab === 'home' && (
          <>
            <button
              onClick={() => setShowDepositPopup(true)}
              className="w-13 h-13 rounded-full shadow-xl overflow-hidden bg-white border border-rose-100 hover:scale-105 transition"
              title="Deposit Bonus"
            >
              <img src="https://91appte.com/assets/png/rewardCenter-f8f2277a.png" alt="Bonus" className="w-full h-full object-contain" />
            </button>
            <button
              onClick={() => setNavTab('turntable')}
              className="w-13 h-13 rounded-full shadow-xl overflow-hidden bg-white border border-amber-100 hover:scale-105 transition"
              title="Invite Wheel"
            >
              <img src="https://91appte.com/assets/png/turntable_icon-9b14cf81.webp" alt="Invite Wheel" className="w-full h-full object-contain" />
            </button>
            <button
              onClick={() => openGame('wheel')}
              className="w-13 h-13 rounded-full shadow-xl overflow-hidden bg-white border border-amber-100 hover:scale-105 transition"
              title="Spin Wheel"
            >
              <img src="https://91appte.com/assets/png/turntable-4464ae2e.png" alt="Wheel" className="w-full h-full object-contain" />
            </button>
          </>
        )}
        <button
          onClick={() => setAccountSubPage('customer_service')}
          className="w-[56px] h-[56px] rounded-full shadow-xl overflow-hidden hover:scale-105 transition"
          title="Customer Service"
        >
          <img src="https://91appte.com/assets/png/icon_sevice-9f0c8455.webp" alt="Support" className="w-full h-full object-cover" />
        </button>
      </div>

      {/* Extra First Deposit Bonus Popup */}
      {showDepositPopup && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-[380px] flex flex-col items-center">
            <div className="w-full bg-white rounded-2xl overflow-hidden shadow-2xl">
              <div className="coral-gradient text-white py-3.5 px-4 text-center">
                <div className="font-bold text-base">Extra first deposit bonus</div>
                <div className="text-[11px] opacity-90 mt-0.5">Each account can only receive rewards once</div>
              </div>
              <div className="p-3 space-y-2 max-h-[55vh] overflow-y-auto bg-[#f7f8ff]">
                {[
                  { dep: 100, bonus: 20 },
                  { dep: 300, bonus: 60 },
                  { dep: 1000, bonus: 150 },
                  { dep: 3000, bonus: 300 },
                  { dep: 10000, bonus: 600 },
                  { dep: 30000, bonus: 1500 },
                  { dep: 100000, bonus: 5000 },
                  { dep: 200000, bonus: 10000 }
                ].map((tier) => (
                  <div key={tier.dep} className="bg-white rounded-xl p-2.5 border border-slate-100 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-[#1e2637]">
                        First deposit <span className="text-[#ff9c19]">{tier.dep.toLocaleString()}</span>
                      </div>
                      <div className="text-[10px] text-[#768096] mt-0.5">
                        Deposit {tier.dep.toLocaleString()} for the first time and get ₹{tier.bonus.toLocaleString()}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[#ff9c19] font-black mb-1">+ ₹{tier.bonus.toLocaleString()}</div>
                      <button
                        onClick={() => { closeDepositPopup(); setWalletView('deposit'); }}
                        className="px-3 py-1 rounded-full border border-[#f95959] text-[#f95959] font-bold text-[11px] hover:bg-rose-50"
                      >
                        Deposit
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-3 bg-white flex items-center justify-between border-t border-slate-100">
                <label className="flex items-center gap-1.5 text-xs text-[#768096] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={noRemindToday}
                    onChange={(e) => setNoRemindToday(e.target.checked)}
                    className="accent-[#f95959]"
                  />
                  <span>No more reminders today</span>
                </label>
                <button
                  onClick={() => { closeDepositPopup(); setNavTab('activity'); }}
                  className="px-5 py-1.5 rounded-full coral-gradient text-white font-bold text-xs"
                >
                  Activity
                </button>
              </div>
            </div>
            <button
              onClick={closeDepositPopup}
              className="mt-3 w-8 h-8 rounded-full border-2 border-white text-white flex items-center justify-center font-bold text-sm hover:bg-white/20"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Coupon & Promo Code (Gifts) Modal */}
      {showGiftModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-[380px] bg-white rounded-2xl overflow-hidden shadow-2xl">
            <div className="coral-gradient text-white p-3 flex items-center justify-between">
              <span className="font-bold text-sm">Gifts & Promo Code</span>
              <button onClick={() => setShowGiftModal(false)} className="text-xs font-bold">✕</button>
            </div>
            <img src="https://91appte.com/assets/png/giftRedeem-bb2f7a92.webp" alt="Gift" className="w-full h-28 object-contain bg-[#f7f8ff]" />
            <form onSubmit={redeemPromo} className="p-4 space-y-3">
              <div className="text-xs text-[#768096]">
                <b className="text-[#1e2637] block text-sm mb-0.5">Hi, We have a gift for you</b>
                Please enter the gift / promo code below (try <span className="font-mono text-[#f95959] font-bold">91CLUB</span> or <span className="font-mono text-[#f95959] font-bold">VIP100</span>)
              </div>
              <input
                type="text"
                required
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder="Please enter gift code"
                className="w-full px-4 py-2.5 rounded-full bg-[#f7f8ff] border border-slate-200 text-sm font-bold uppercase text-[#1e2637]"
              />
              <button
                type="submit"
                disabled={redeeming}
                className="w-full py-2.5 rounded-full coral-gradient text-white font-bold text-sm shadow"
              >
                {redeeming ? 'Redeeming...' : 'Receive'}
              </button>
              {promoHistory.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-1 max-h-28 overflow-y-auto">
                  <div className="text-[11px] font-bold text-[#768096]">Redeemed History</div>
                  {promoHistory.map((r) => (
                    <div key={r.id} className="flex justify-between text-xs">
                      <span className="font-mono font-bold text-[#1e2637]">{r.code}</span>
                      <span className="text-[#18b660] font-bold">+₹{r.amount}</span>
                    </div>
                  ))}
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* User Notification Center Drawer */}
      {showNotifCenter && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center">
          <div className="w-full max-w-[540px] bg-white rounded-t-2xl overflow-hidden shadow-2xl max-h-[80vh] flex flex-col">
            <div className="coral-gradient text-white px-4 py-3 flex items-center justify-between">
              <span className="font-bold text-sm flex items-center gap-2"><Bell className="w-4 h-4" /> Notification Center</span>
              <button onClick={() => setShowNotifCenter(false)} className="text-xs font-bold">Close ✕</button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5 bg-[#f7f8ff] flex-1">
              {notifications.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#768096]">No notifications yet</div>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="card-91 p-3.5 border-l-4 border-[#f95959]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-[#1e2637]">{n.title}</span>
                      <span className="text-[10px] text-[#768096]">{n.created_at}</span>
                    </div>
                    <p className="text-xs text-[#768096] mt-1 leading-relaxed">{n.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bet History Drawer */}
      {showBetHistory && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center">
          <div className="w-full max-w-[540px] bg-white rounded-t-2xl p-4 max-h-[75vh] overflow-y-auto space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="font-bold text-[#1e2637]">My game history</span>
              <button onClick={() => setShowBetHistory(false)} className="text-xs font-bold text-[#f95959]">Close</button>
            </div>
            {bets.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#768096]">No bets placed yet</div>
            ) : (
              bets.map((b) => (
                <div key={b.id} className="p-3 rounded-xl bg-[#f7f8ff] flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-[#1e2637] uppercase">{b.game_key.replace('_', ' ')}</div>
                    <div className="text-[#768096] font-mono">{b.round_code} • Stake: ₹{b.bet_amount}</div>
                  </div>
                  <div className={`font-black ${b.status === 'won' ? 'text-[#18b660]' : 'text-[#fb5b5b]'}`}>
                    {b.status === 'won' ? `+₹${b.payout}` : `-₹${b.bet_amount}`}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Fixed 5-Tab Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[400px] bg-white border-t border-slate-200 px-2 py-1.5 flex items-center justify-around z-40">
        {[
          { id: 'home', label: 'Home', icon: Home },
          { id: 'activity', label: 'Activity', icon: Gift }
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setNavTab(t.id)}
            className={`flex flex-col items-center gap-0.5 text-[11px] font-semibold ${navTab === t.id ? 'text-[#f95959]' : 'text-[#768096]'}`}
          >
            <t.icon className="w-5 h-5" />
            <span>{t.label}</span>
          </button>
        ))}

        {/* Center Raised Get ₹500 Wheel */}
        <button onClick={() => setNavTab('turntable')} className="flex flex-col items-center -mt-6">
          <div className="w-13 h-13 rounded-full bg-white border-2 border-amber-300 shadow-lg flex items-center justify-center overflow-hidden">
            <img src="https://91appte.com/assets/png/turntable-4464ae2e.png" alt="Get ₹500" className="w-11 h-11 object-contain" />
          </div>
          <span className="text-[11px] font-bold mt-0.5 text-[#f95959]">
            Get ₹500
          </span>
        </button>

        {[
          { id: 'promotion', label: 'Promotion', icon: Users },
          { id: 'account', label: 'Account', icon: UserIcon }
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setNavTab(t.id)}
            className={`flex flex-col items-center gap-0.5 text-[11px] font-semibold ${navTab === t.id ? 'text-[#f95959]' : 'text-[#768096]'}`}
          >
            <t.icon className="w-5 h-5" />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
