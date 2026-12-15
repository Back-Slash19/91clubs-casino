import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Copy,
  ExternalLink,
  CheckCircle2,
  Clock,
  XCircle,
  Landmark,
  User,
  CreditCard,
  Smartphone,
  Mail,
  KeyRound,
  AlertCircle
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const DEPOSIT_METHODS = [
  {
    id: 'Wake UP-APP',
    badge: '+2%',
    img: 'https://91appte.com/apiimages/BDGWin/payNameIcon/payNameIcon2_20240324160846gdbv.png',
    channels: [
      { name: 'SG-pay', range: 'Balance:200 - 50K' },
      { name: 'TB-pay', range: 'Balance:200 - 50K' },
      { name: 'LG-pay', range: 'Balance:200 - 50K' },
      { name: 'FAST-UPIPay', range: 'Balance:200 - 50K' },
      { name: 'YaYa-APPpay', range: 'Balance:200 - 50K' }
    ]
  },
  {
    id: 'WALLET',
    badge: '+2%',
    img: 'https://91appte.com/apiimages/BDGWin/payNameIcon/payNameIcon_20240324160932wef3.png',
    channels: [
      { name: 'WALLET-PAY', range: 'Balance:200 - 50K' },
      { name: 'UPI-WALLET', range: 'Balance:300 - 50K' }
    ]
  },
  {
    id: 'USDT',
    badge: '+6%',
    img: 'https://91appte.com/assets/png/usdt-40311708.webp',
    channels: [
      { name: 'UPAY-USDT', range: 'Balance:10 - 100K', bonus: '2% bonus' }
    ]
  }
];

const WITHDRAW_METHODS = [
  {
    id: 'BANK CARD',
    img: '/assets/withdraw-bank.png',
    addLabel: 'Add a bank account number',
    needsNotice: true,
    range: '₹110.00-₹90,000.00',
    times: 3
  },
  {
    id: 'USDT',
    img: '/assets/withdraw-usdt.webp',
    addLabel: 'Add address',
    needsNotice: true,
    range: '₹1,000.00-₹100,000.00',
    times: 5
  },
  {
    id: 'UPI',
    img: '/assets/withdraw-upi.png',
    addLabel: 'Add UPI',
    needsNotice: false,
    range: '₹500.00-₹90,000.00',
    times: 3
  },
  {
    id: 'C2C-Wallet',
    img: '/assets/withdraw-c2c.jpg',
    addLabel: 'Add',
    needsNotice: false,
    range: '₹500.00-₹50,000.00',
    times: 3
  }
];

export default function Wallet91View({ initialSubView = 'wallet', onBack }) {
  const { user, refreshUser, addToast } = useAuth();
  const [subView, setSubView] = useState(initialSubView); // 'wallet' | 'deposit' | 'withdraw' | 'history' | 'deposit_history' | 'withdraw_history'
  const [links, setLinks] = useState([]);
  const [selectedLink, setSelectedLink] = useState(null);
  const [depositMethodTab, setDepositMethodTab] = useState('Wake UP-APP');
  const [selectedChannel, setSelectedChannel] = useState('SG-pay');
  const [amount, setAmount] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [withdrawMethod, setWithdrawMethod] = useState('BANK CARD');
  const [showBeneficiaryForm, setShowBeneficiaryForm] = useState(false);
  const [payoutDetails, setPayoutDetails] = useState('');
  const [transactions, setTransactions] = useState([]);
  const [eligibility, setEligibility] = useState(null);
  const [historyFilter, setHistoryFilter] = useState('All');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [cashierOrder, setCashierOrder] = useState(null);
  const [cashierSeconds, setCashierSeconds] = useState(600);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmingOrder, setConfirmingOrder] = useState(null);
  const [confirmingSeconds, setConfirmingSeconds] = useState(600);
  const [savedBank, setSavedBank] = useState(() => {
    try {
      const raw = localStorage.getItem('saved_bank_account');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [bankForm, setBankForm] = useState({
    bank: '',
    name: '',
    accountNumber: '',
    phone: '',
    email: '',
    ifsc: ''
  });
  const [showBankPicker, setShowBankPicker] = useState(false);

  const loadData = async () => {
    try {
      const [linksRes, txRes, eligRes] = await Promise.all([
        apiFetch('/api/payment-links'),
        apiFetch('/api/wallet/transactions'),
        apiFetch('/api/wallet/eligibility')
      ]);
      setLinks(linksRes.links || []);
      if (linksRes.links?.length && !selectedLink) setSelectedLink(linksRes.links[0]);
      setTransactions(txRes.transactions || []);
      setEligibility(eligRes.eligibility || null);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    setSubView(initialSubView);
  }, [initialSubView]);

  const isWalletPopRef = useRef(false);
  const lastSubViewRef = useRef(initialSubView);

  useEffect(() => {
    const onPop = (e) => {
      if (e.state && typeof e.state.walletSubView === 'string') {
        isWalletPopRef.current = true;
        setSubView(e.state.walletSubView);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (isWalletPopRef.current) {
      isWalletPopRef.current = false;
      lastSubViewRef.current = subView;
      return;
    }
    if (subView !== lastSubViewRef.current) {
      lastSubViewRef.current = subView;
      const cur = window.history.state || {};
      window.history.pushState({ ...cur, walletSubView: subView }, '');
    }
  }, [subView]);

  useEffect(() => {
    if (subView !== 'deposit_cashier') return;
    const t = setInterval(() => {
      setCashierSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [subView]);

  useEffect(() => {
    if (subView !== 'deposit_confirming') return;
    const t = setInterval(() => {
      setConfirmingSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [subView]);

  const startDepositOrder = (e) => {
    e.preventDefault();
    if (!selectedLink) {
      setError('No active payment method configured by admin.');
      return;
    }
    if (!amount || Number(amount) <= 0) {
      setError('Please enter deposit amount.');
      return;
    }
    setError('');
    setCashierOrder({
      orderNo: `RC${new Date().toISOString().slice(0, 10).replace(/-/g, '')}${Date.now().toString().slice(-6)}`,
      amount: Number(amount),
      method: depositMethodTab,
      channel: selectedChannel
    });
    setCashierSeconds(300);
    setSubView('deposit_cashier');
  };

  const openConfirmModal = (e) => {
    e.preventDefault();
    if (!referenceId.trim()) {
      setError('Please enter your 12-digit UTR / Ref No.');
      return;
    }
    setError('');
    setShowConfirmModal(true);
  };

  const handleDeposit = async () => {
    if (!selectedLink) {
      setError('No active payment method configured by admin.');
      return;
    }
    if (!amount || Number(amount) <= 0) {
      setError('Please enter deposit amount.');
      return;
    }
    setError('');
    setSubmitting(true);
    const utrVal = referenceId.trim();
    const txNo = `P${new Date().toISOString().slice(0, 10).replace(/-/g, '')}${Date.now()}`;
    const paidAmt = Number(amount);
    try {
      const res = await apiFetch('/api/wallet/deposit', {
        method: 'POST',
        body: JSON.stringify({
          amount: paidAmt,
          paymentMethodId: selectedLink.id,
          referenceId: utrVal
        })
      });
      addToast('Deposit Submitted', res.message, 'success');
      setShowConfirmModal(false);
      setConfirmingOrder({
        amount: paidAmt,
        utr: utrVal,
        txNo
      });
      setConfirmingSeconds(598);
      setReferenceId('');
      setAmount('');
      loadData();
      setSubView('deposit_confirming');
    } catch (err) {
      setShowConfirmModal(false);
      setError(err.message);
      addToast('Deposit Failed', err.message, 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/wallet/withdraw', {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(amount),
          payoutDetails: `[${withdrawMethod}] ${payoutDetails || 'Saved Account'}`
        })
      });
      addToast('Withdrawal Requested', res.message, 'info');
      setPayoutDetails('');
      setAmount('');
      refreshUser();
      loadData();
      setSubView('withdraw_history');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const copyText = (text) => {
    navigator.clipboard?.writeText(text);
    addToast('Copied', 'Copied to clipboard', 'info');
  };

  const activeDepositMethod = DEPOSIT_METHODS.find((m) => m.id === depositMethodTab) || DEPOSIT_METHODS[0];
  const activeWithdrawMeta = WITHDRAW_METHODS.find((m) => m.id === withdrawMethod) || WITHDRAW_METHODS[2];

  const isHistoryView = subView === 'history' || subView === 'deposit_history' || subView === 'withdraw_history';
  const filteredTransactions = transactions.filter((tx) => {
    if (subView === 'deposit_history') return tx.type === 'deposit';
    if (subView === 'withdraw_history') return tx.type === 'withdraw';
    return true;
  });

  const depositTxs = transactions.filter((t) => t.type === 'deposit');
  const withdrawTxs = transactions.filter((t) => t.type === 'withdraw');

  const headerTitle =
    subView === 'wallet'
      ? 'Wallet'
      : subView === 'deposit'
      ? 'Deposit'
      : subView === 'deposit_cashier'
      ? 'Online payment'
      : subView === 'deposit_confirming'
      ? 'Confirming Payment'
      : subView === 'withdraw'
      ? 'Withdraw'
      : subView === 'add_bank'
      ? 'Add a bank account number'
      : subView === 'deposit_history'
      ? 'Deposit history'
      : subView === 'withdraw_history'
      ? 'Withdrawal history'
      : 'Transaction history';

  return (
    <div className="app-shell pb-24 bg-[#f7f8ff] min-h-screen">
      {/* Top Navbar */}
      {subView === 'wallet' ? (
        <div
          className="text-white px-4 pt-3 pb-12"
          style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
        >
          <div className="flex items-center justify-between h-9">
            <button onClick={onBack} className="w-8 flex items-center justify-start">
              <ChevronLeft className="w-6 h-6" />
            </button>
            <div className="text-[18px] font-normal">Wallet</div>
            <div className="w-8" />
          </div>
          <div className="flex flex-col items-center justify-center mt-3">
            <img src="/assets/icon-wallet1.svg" alt="" className="w-[44px] h-[44px] object-contain" />
            <div className="text-[24px] font-normal mt-1.5 leading-tight">
              ₹{Number(user?.coins || 0).toFixed(2)}
            </div>
            <div className="text-[13px] opacity-95 mt-0.5">Total balance</div>
          </div>
        </div>
      ) : (
        <div className="bg-white text-[#1e2637] px-3 h-[46px] flex items-center justify-between sticky top-0 z-30">
          <button
            onClick={() => {
              if (subView === 'deposit_history' || subView === 'deposit_cashier' || subView === 'deposit_confirming') setSubView('deposit');
              else if (subView === 'withdraw_history' || subView === 'add_bank') setSubView('withdraw');
              else onBack();
            }}
            className="w-24 flex items-center justify-start text-[#1e2637]"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="text-[17px] font-normal text-[#1e2637]">{headerTitle}</div>
          <div className="w-24 flex items-center justify-end">
            {subView === 'deposit' && (
              <button onClick={() => setSubView('deposit_history')} className="text-[13px] text-[#1e2637]">
                Deposit history
              </button>
            )}
            {subView === 'deposit_cashier' && (
              <button onClick={() => setSubView('deposit')} className="text-[13px] text-[#f95959]">
                Cancel order
              </button>
            )}
            {subView === 'withdraw' && (
              <button onClick={() => setSubView('withdraw_history')} className="text-[13px] text-[#1e2637]">
                Withdrawal history
              </button>
            )}
          </div>
        </div>
      )}

      <div className={`px-3 space-y-3 ${subView === 'wallet' ? '-mt-6' : 'pt-3'}`}>
        {error && (
          <div className="p-3 rounded-[10px] bg-rose-50 border border-rose-200 text-rose-600 text-xs font-medium">
            {error}
          </div>
        )}

        {/* WALLET OVERVIEW (#/wallet) */}
        {subView === 'wallet' && (
          <>
            <div className="bg-white rounded-[11px] p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] space-y-4">
              {/* Two Circular Progress Rings */}
              <div className="grid grid-cols-2 gap-4 text-center pt-1">
                <div className="flex flex-col items-center">
                  <div className="relative w-[88px] h-[88px]">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="42" stroke="#f0f0f5" strokeWidth="8" fill="none" />
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        stroke="#f95959"
                        strokeWidth="8"
                        fill="none"
                        strokeDasharray="263.89"
                        strokeDashoffset="0"
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center text-[15px] text-[#1e2637]">
                      100%
                    </div>
                  </div>
                  <div className="text-[15px] font-normal mt-2 text-[#1e2637]">
                    ₹{Number(user?.coins || 0).toFixed(2)}
                  </div>
                  <div className="text-[13px] text-[#768096] mt-0.5">Main wallet</div>
                </div>

                <div className="flex flex-col items-center">
                  <div className="relative w-[88px] h-[88px]">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="42" stroke="#f0f0f5" strokeWidth="8" fill="none" />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center text-[15px] text-[#1e2637]">
                      0%
                    </div>
                  </div>
                  <div className="text-[15px] font-normal mt-2 text-[#1e2637]">₹0.00</div>
                  <div className="text-[13px] text-[#768096] mt-0.5">3rd party wallet</div>
                </div>
              </div>

              <button
                onClick={() => {
                  refreshUser();
                  addToast('Wallet', 'Main wallet synced', 'success');
                }}
                className="w-full h-[38px] rounded-full text-white text-[15px] font-bold flex items-center justify-center"
                style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
              >
                Main wallet transfer
              </button>

              {/* 4 Quick Actions */}
              <div className="grid grid-cols-4 gap-2 pt-1 text-center text-[12px] text-[#1e2637]">
                <button onClick={() => setSubView('deposit')} className="flex flex-col items-center gap-1.5">
                  <div className="w-[46px] h-[46px] rounded-[14px] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.06)] flex items-center justify-center">
                    <img src="https://91appte.com/assets/png/rechargeIcon-e515aee4.webp" alt="" className="w-7 h-7 object-contain" />
                  </div>
                  <span className="leading-tight">Deposit</span>
                </button>
                <button onClick={() => setSubView('withdraw')} className="flex flex-col items-center gap-1.5">
                  <div className="w-[46px] h-[46px] rounded-[14px] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.06)] flex items-center justify-center">
                    <img src="https://91appte.com/assets/png/widthdrawBlue-80197e64.webp" alt="" className="w-7 h-7 object-contain" />
                  </div>
                  <span className="leading-tight">Withdraw</span>
                </button>
                <button onClick={() => setSubView('deposit_history')} className="flex flex-col items-center gap-1.5">
                  <div className="w-[46px] h-[46px] rounded-[14px] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.06)] flex items-center justify-center">
                    <img src="https://91appte.com/assets/png/rechargeHistory-b5a853c0.webp" alt="" className="w-7 h-7 object-contain" />
                  </div>
                  <span className="leading-tight">Deposit history</span>
                </button>
                <button onClick={() => setSubView('withdraw_history')} className="flex flex-col items-center gap-1.5">
                  <div className="w-[46px] h-[46px] rounded-[14px] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.06)] flex items-center justify-center">
                    <img src="https://91appte.com/assets/png/withdrawHistory-fb2bafcf.webp" alt="" className="w-7 h-7 object-contain" />
                  </div>
                  <span className="leading-tight">Withdrawal history</span>
                </button>
              </div>
            </div>

            {/* Game Wallets Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="relative overflow-hidden bg-white rounded-[8px] py-4 px-3 text-center shadow-[0_1px_6px_rgba(0,0,0,0.02)]">
                <img src="/assets/icon-Lottery.svg" alt="" className="w-12 h-12 opacity-10 absolute right-1 bottom-1 pointer-events-none" />
                <div className="text-[14px] text-[#1e2637]">{Number(user?.coins || 0).toFixed(2)}</div>
                <div className="text-[13px] text-[#768096] mt-1">Lottery</div>
              </div>
              <div
                className="relative overflow-hidden rounded-[8px] py-4 px-3 text-center text-white shadow-[0_2px_8px_rgba(249,89,89,0.2)]"
                style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
              >
                <div className="text-[14px]">0.00</div>
                <div className="text-[13px] opacity-95 mt-1">ARGame</div>
              </div>
            </div>
          </>
        )}

        {/* DEPOSIT (#/wallet/Recharge) */}
        {subView === 'deposit' && (
          <form onSubmit={startDepositOrder} className="space-y-3 pb-20">
            {/* Coral Wave Balance Card */}
            <div
              className="rounded-[10px] p-4 text-white h-[138px] flex flex-col justify-between bg-cover bg-center shadow-sm"
              style={{ backgroundImage: 'url(https://91appte.com/assets/png/TotalAssetsBg-81d648d4.webp)' }}
            >
              <div className="flex items-center gap-1.5 text-[14px]">
                <img src="https://91appte.com/assets/png/balance-e39ce400.webp" alt="" className="w-[18px] h-[18px] object-contain" />
                <span>Balance</span>
              </div>
              <div className="flex items-center gap-2 text-[24px] font-bold">
                <span>₹{Number(user?.coins || 0).toFixed(2)}</span>
                <button type="button" onClick={refreshUser}>
                  <img src="https://91appte.com/assets/png/refresh-8e0efe26.webp" alt="Refresh" className="w-5 h-5 object-contain" />
                </button>
              </div>
              <div className="text-right text-[13px] tracking-widest opacity-90">**** &nbsp; ****</div>
            </div>

            {/* 4-Col Payment Method Grid */}
            <div className="grid grid-cols-4 gap-2">
              {DEPOSIT_METHODS.map((m) => {
                const active = depositMethodTab === m.id;
                return (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() => {
                      setDepositMethodTab(m.id);
                      setSelectedChannel(m.channels[0].name);
                    }}
                    className={`relative h-[92px] rounded-[6px] p-2 flex flex-col items-center justify-center gap-1.5 transition shadow-[0_1px_6px_rgba(0,0,0,0.03)] ${
                      active ? 'text-white' : 'bg-white text-[#1e2637]'
                    }`}
                    style={active ? { background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' } : undefined}
                  >
                    <span
                      className="absolute -top-0.5 right-0 text-[10px] font-bold text-white px-1.5 py-0.5 bg-contain bg-no-repeat bg-center"
                      style={{ backgroundImage: 'url(https://91appte.com/assets/png/gift-55dc786a.webp)' }}
                    >
                      {m.badge}
                    </span>
                    <img src={m.img} alt={m.id} className="w-9 h-9 object-contain" />
                    <span className="text-[11px] leading-tight text-center">{m.id}</span>
                  </button>
                );
              })}
            </div>

            {/* Select Channel Card */}
            <div className="bg-white rounded-[10px] p-3.5 space-y-3 shadow-[0_1px_6px_rgba(0,0,0,0.02)]">
              <div className="flex items-center gap-2 text-[15px] text-[#1e2637]">
                <img src="/assets/icon-quickpay2.svg" alt="" className="w-5 h-5 object-contain" />
                <span>Select channel</span>
              </div>
                <div className={`grid gap-2 ${depositMethodTab === 'USDT' ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {activeDepositMethod.channels.map((ch) => {
                  const active = selectedChannel === ch.name;
                  return (
                    <button
                      type="button"
                      key={ch.name}
                      onClick={() => setSelectedChannel(ch.name)}
                      className={`rounded-[6px] px-3 py-2.5 text-left transition ${
                        active ? 'text-white' : 'bg-[#f6f6f6] text-[#1e2637]'
                      }`}
                      style={active ? { background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' } : undefined}
                    >
                      <div className="text-[13px] leading-tight">{ch.name}</div>
                      <div className={`text-[11px] mt-0.5 ${active ? 'text-white/90' : 'text-[#768096]'}`}>{ch.range}</div>
                      {ch.bonus && <div className="text-[11px] text-[#feaa57] font-semibold mt-0.5">{ch.bonus}</div>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Deposit Amount Card */}
            <div className="bg-white rounded-[10px] p-3.5 space-y-3 shadow-[0_1px_6px_rgba(0,0,0,0.02)]">
              <div className="flex items-center gap-2 text-[15px] text-[#1e2637]">
                <img src="/assets/icon-saveWallet.svg" alt="" className="w-5 h-5 object-contain" />
                <span>Deposit amount</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[300, 500, 1000, 10000, 20000, 50000].map((v) => {
                  const active = Number(amount) === v;
                  return (
                    <button
                      type="button"
                      key={v}
                      onClick={() => setAmount(String(v))}
                      className={`h-[34px] rounded-[5px] border text-[14px] flex items-center justify-center gap-1 ${
                        active ? 'border-[#f95959] bg-rose-50/50 text-[#f95959]' : 'border-[#e8e8ee] bg-white'
                      }`}
                    >
                      <span className="text-[#969799] text-[12px]">₹</span>
                      <span className="text-[#f95959] font-medium">{v >= 1000 ? `${v / 1000}K` : v}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 bg-[#f7f8ff] rounded-full px-3.5 h-[40px]">
                <span className="text-[#f95959] font-bold text-[16px]">₹</span>
                <input
                  type="number"
                  required
                  min={selectedLink?.min_amount || 100}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="₹200.00 - ₹50,000.00"
                  className="flex-1 bg-transparent text-[14px] text-[#1e2637] outline-none placeholder:text-[#a8adb8]"
                />
                {amount && (
                  <button type="button" onClick={() => setAmount('')}>
                    <img src="https://91appte.com/assets/png/clean-82487515.webp" alt="Clear" className="w-4 h-4 object-contain" />
                  </button>
                )}
              </div>
            </div>

            {/* Recharge Instructions */}
            <div className="bg-white rounded-[10px] p-3.5 space-y-2.5 shadow-[0_1px_6px_rgba(0,0,0,0.02)]">
              <div className="flex items-center gap-2 text-[15px] text-[#1e2637]">
                <img src="/assets/icon-shuoming.svg" alt="" className="w-5 h-5 object-contain" />
                <span>Recharge instructions</span>
              </div>
              <div className="border border-[#ebedf0] rounded-[8px] p-3 space-y-2 text-[12px] text-[#768096] leading-relaxed">
                <p className="flex gap-2"><span className="text-[#f95959]">◆</span><span>If the transfer time is up, please fill out the deposit form again.</span></p>
                <p className="flex gap-2"><span className="text-[#f95959]">◆</span><span>The transfer amount must match the order you created, otherwise the money cannot be credited successfully.</span></p>
                <p className="flex gap-2"><span className="text-[#f95959]">◆</span><span>If you transfer the wrong amount, our company will not be responsible for the lost amount!</span></p>
                <p className="flex gap-2"><span className="text-[#f95959]">◆</span><span>Note: do not cancel the deposit order after the money has been transferred.</span></p>
              </div>
            </div>

            {/* Deposit History Preview */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2 text-[15px] text-[#1e2637]">
                <img src="/assets/icon-historyHead.svg" alt="" className="w-5 h-5 object-contain" />
                <span>Deposit history</span>
              </div>
              {depositTxs.length === 0 ? (
                <div className="py-6 flex flex-col items-center justify-center text-[#969799] text-xs">
                  <img src="/assets/icon-empty.svg" alt="" className="w-32 h-32 object-contain opacity-90" />
                  <span className="-mt-2">No data</span>
                </div>
              ) : (
                depositTxs.slice(0, 3).map((tx) => (
                  <div key={tx.id} className="bg-white rounded-[8px] p-3 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-[#1e2637]">{tx.payment_method_name}</div>
                      <div className="text-[#768096] text-[11px]">{tx.reference_id}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-[#18b660]">+₹{tx.amount}</div>
                      <div className="text-[10px] text-[#768096] capitalize">{tx.status}</div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Sticky Bottom Bar */}
            <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[400px] bg-white px-3 py-2.5 border-t border-[#f0f0f5] flex items-center justify-between z-30">
              <div>
                <div className="text-[11px] text-[#768096]">Recharge Method:</div>
                <div className="text-[13px] font-medium text-[#1e2637]">{selectedChannel}</div>
              </div>
              <button
                type="submit"
                disabled={submitting || !amount}
                className="w-[156px] h-[42px] rounded-[6px] text-white text-[15px] font-medium disabled:bg-[#cfd4dc]"
                style={
                  amount && !submitting
                    ? { background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }
                    : { backgroundColor: '#cfd4dc' }
                }
              >
                {submitting ? 'Submitting...' : 'Deposit'}
              </button>
            </div>
          </form>
        )}

        {/* DEPOSIT CASHIER / SECURE UPI PAYMENT PAGE */}
        {subView === 'deposit_cashier' && cashierOrder && (() => {
          const rawAccount = (selectedLink?.account_or_url || '91club@upi').trim();
          const isHttpLink = /^https?:\/\//i.test(rawAccount);
          const isUpiUri = /^upi:\/\//i.test(rawAccount);
          const amtFixed = Number(cashierOrder.amount).toFixed(2);
          const upiQuery = `pa=${encodeURIComponent(rawAccount)}&pn=${encodeURIComponent('91CLUB')}&am=${amtFixed}&cu=INR&tn=${encodeURIComponent(cashierOrder.orderNo)}`;
          const qrData = isHttpLink || isUpiUri ? rawAccount : `upi://pay?${upiQuery}`;
          const appLinks = [
            {
              name: 'Paytm',
              href: isHttpLink ? rawAccount : `paytmmp://pay?${upiQuery}`,
              logo: '/assets/logo-paytm.svg'
            },
            {
              name: 'PhonePe',
              href: isHttpLink ? rawAccount : `phonepe://pay?${upiQuery}`,
              logo: '/assets/logo-phonepe.svg'
            },
            {
              name: 'Google Pay',
              href: isHttpLink ? rawAccount : `tez://upi/pay?${upiQuery}`,
              logo: '/assets/logo-gpay.svg'
            }
          ];

          return (
            <form onSubmit={openConfirmModal} className="space-y-3 pb-20">
              {/* Purple Secure UPI Payment Header Banner */}
              <div
                className="rounded-[12px] py-3 px-4 text-white text-center shadow-sm flex items-center justify-between"
                style={{ background: 'linear-gradient(90deg, #635bff 0%, #5b52f5 100%)' }}
              >
                <span className="text-[11px] font-mono bg-white/15 px-2 py-0.5 rounded-full">
                  {String(Math.floor(cashierSeconds / 60)).padStart(2, '0')}:{String(cashierSeconds % 60).padStart(2, '0')}
                </span>
                <span className="text-[16px] font-bold">Secure UPI Payment</span>
                <span className="text-[10px] opacity-85 font-mono">#{cashierOrder.orderNo.slice(-6)}</span>
              </div>

              {/* Card 1: You are paying + QR Code + UPI ID Copy */}
              <div className="bg-white rounded-[12px] p-4 space-y-3 shadow-[0_2px_10px_rgba(0,0,0,0.04)] text-center">
                <div className="text-[12px] text-[#768096]">You are paying</div>
                <div className="text-[28px] font-black text-[#635bff] leading-none">
                  ₹{amtFixed}
                </div>

                <div className="bg-[#f8f9fb] rounded-[10px] py-4 flex flex-col items-center justify-center">
                  <div className="bg-white p-2 rounded-[8px] shadow-xs border border-[#eceef5]">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=165x165&data=${encodeURIComponent(qrData)}`}
                      alt="UPI Payment QR"
                      className="w-[165px] h-[165px] object-contain"
                    />
                  </div>
                </div>

                <div className="bg-[#f7f8ff] rounded-[8px] px-3 py-2 flex items-center justify-between gap-2 border border-[#eceef5]">
                  <span className="font-semibold text-[13px] text-[#1e2637] truncate">{rawAccount}</span>
                  <div className="flex gap-1.5 shrink-0">
                    {isHttpLink && (
                      <a
                        href={rawAccount}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-[6px] bg-[#635bff] text-white text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        Open <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(rawAccount);
                        addToast('Copied', 'UPI ID copied! Complete payment & enter UTR.', 'success');
                      }}
                      className="px-3 py-1 rounded-[6px] bg-[#ff9c19] text-white text-[11px] font-bold"
                    >
                      Copy
                    </button>
                  </div>
                </div>
              </div>

              {/* Card 2: Pay with your favorite app (Real UPI Deep Links) */}
              <div className="bg-white rounded-[12px] p-4 space-y-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
                <div className="text-[15px] font-medium text-[#1e2637] text-center mb-1">
                  Pay with your favorite app
                </div>
                {appLinks.map((app) => (
                  <a
                    key={app.name}
                    href={app.href}
                    onClick={() => addToast(app.name, `Opening ${app.name} for ₹${amtFixed}...`, 'info')}
                    className="w-full px-3 py-2.5 rounded-[8px] border border-[#eceef5] flex items-center justify-between hover:border-[#635bff] transition"
                  >
                    <span className="flex items-center gap-3">
                      <img src={app.logo} alt={app.name} className="w-10 h-6 object-contain" />
                      <span className="text-[13px] font-medium text-[#1e2637]">{app.name}</span>
                    </span>
                    <span className="text-[#969799] text-sm">›</span>
                  </a>
                ))}
              </div>

              {/* Card 3: Step 2: Submit UTR */}
              <div className="bg-white rounded-[12px] p-4 space-y-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.04)] text-center">
                <div className="text-[16px] font-bold text-[#1e2637]">Step 2: Submit UTR</div>
                <div className="text-[11px] text-[#768096]">After payment, enter the 12-digit UTR/Ref No. below.</div>
                <input
                  type="text"
                  required
                  value={referenceId}
                  onChange={(e) => setReferenceId(e.target.value)}
                  placeholder="Enter 12-Digit UTR Here"
                  className="w-full px-4 h-[42px] rounded-[8px] bg-white border border-[#e3e5ec] text-center text-[14px] font-bold text-[#1e2637] outline-none focus:border-[#635bff] placeholder:text-[#969799]"
                />
              </div>

              {/* Card 4: Important Instructions */}
              <div className="bg-white rounded-[12px] p-4 space-y-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.04)] text-[11px] text-[#768096] leading-relaxed">
                <div className="font-bold text-[#1e2637] text-[12px] mb-1">Important Instructions:</div>
                <p>1. Complete the transaction in <span className="text-[#f95959] font-bold">5 minutes.</span></p>
                <p>2. Ensure the transfer amount exactly matches the amount shown above.</p>
                <p>3. After successful payment, you <span className="text-[#f95959] font-bold">MUST</span> submit the 12-digit UTR number to complete the recharge.</p>
              </div>

              {/* Sticky Bottom Submit Ref Number Bar */}
              <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[400px] bg-white p-2.5 border-t border-[#eceef5] z-30">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-[42px] rounded-[8px] bg-[#635bff] text-white text-[14px] font-bold shadow disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Submit Ref Number'}
                </button>
              </div>

              {/* Confirm Submission Modal */}
              {showConfirmModal && (
                <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
                  <div className="w-full max-w-[320px] bg-white rounded-[14px] p-5 shadow-2xl space-y-4">
                    <div className="text-center text-[17px] font-bold text-[#635bff]">Confirm Submission</div>
                    <div className="text-[13px] text-[#1e2637] space-y-1.5">
                      <div>Please confirm the details:</div>
                      <div><span className="font-bold">Amount:</span> ₹{amtFixed}</div>
                      <div><span className="font-bold">UTR/Ref No:</span> {referenceId}</div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleDeposit}
                        className="h-[36px] rounded-[6px] bg-[#635bff] text-white text-[13px] font-bold disabled:opacity-60"
                      >
                        {submitting ? 'Confirming...' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => setShowConfirmModal(false)}
                        className="h-[36px] rounded-[6px] bg-[#ff9c19] text-white text-[13px] font-bold"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </form>
          );
        })()}

        {/* DEPOSIT CONFIRMING PAGE */}
        {subView === 'deposit_confirming' && confirmingOrder && (
          <div className="bg-white rounded-[12px] p-5 min-h-[75vh] flex flex-col items-center justify-start pt-8 space-y-5 shadow-[0_1px_6px_rgba(0,0,0,0.03)]">
            <div className="flex items-center gap-1.5 text-[14px] font-bold text-[#1e2637]">
              <AlertCircle className="w-4 h-4 text-[#635bff]" />
              <span>
                {Math.floor(confirmingSeconds / 60)}m {String(confirmingSeconds % 60).padStart(2, '0')}s
              </span>
            </div>

            <div className="text-[34px] font-bold text-[#1e2637] leading-none">
              ₹{Number(confirmingOrder.amount).toFixed(2)}
            </div>

            <div className="w-full space-y-2 text-[11px] text-[#768096] pt-2">
              <div className="flex items-center justify-between">
                <span>UTR / Ref No</span>
                <span className="font-mono text-[#1e2637]">{confirmingOrder.utr}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Transaction No</span>
                <span className="font-mono text-[#1e2637]">{confirmingOrder.txNo}</span>
              </div>
            </div>

            <div className="text-center space-y-1.5 pt-4">
              <div className="text-[14px] font-medium text-[#1e2637]">
                The transaction is being confirmed, please do not close the page
              </div>
              <div className="text-[11px] text-[#969799]">
                Generally, your transfer will be confirmed within 10 minutes
              </div>
            </div>

            <div className="w-full h-[42px] rounded-[8px] bg-[#00b14f] text-white text-[14px] font-medium flex items-center justify-center gap-2 shadow-sm">
              <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              <span>confirming</span>
            </div>

            <button
              type="button"
              onClick={() => setSubView('deposit_history')}
              className="text-[12px] text-[#635bff] font-medium underline pt-2"
            >
              View Deposit History
            </button>
          </div>
        )}

        {/* WITHDRAW (#/wallet/Withdraw) */}
        {subView === 'withdraw' && (
          <form onSubmit={handleWithdraw} className="space-y-3 pb-10">
            {/* Coral Wave Available Balance Card */}
            <div
              className="rounded-[10px] p-4 text-white h-[138px] flex flex-col justify-between bg-cover bg-center shadow-sm"
              style={{ backgroundImage: 'url(https://91appte.com/assets/png/TotalAssetsBg-81d648d4.webp)' }}
            >
              <div className="flex items-center gap-1.5 text-[14px]">
                <img src="https://91appte.com/assets/png/balance-e39ce400.webp" alt="" className="w-[18px] h-[18px] object-contain" />
                <span>Available balance</span>
              </div>
              <div className="flex items-center gap-2 text-[24px] font-bold">
                <span>₹{Number(user?.coins || 0).toFixed(2)}</span>
                <button type="button" onClick={refreshUser}>
                  <img src="https://91appte.com/assets/png/refresh-8e0efe26.webp" alt="Refresh" className="w-5 h-5 object-contain" />
                </button>
              </div>
              <div className="text-right text-[13px] tracking-widest opacity-90">**** &nbsp; ****</div>
            </div>

            {eligibility && (!eligibility.wagerComplete || !eligibility.depositComplete) && (
              <div className="bg-white rounded-[10px] p-3 space-y-1.5 border-l-4 border-[#f95959] text-xs">
                <div className="font-bold text-[#1e2637]">Withdrawal Requirements</div>
                <div className="flex justify-between">
                  <span className={eligibility.wagerComplete ? 'text-[#18b660]' : 'text-[#768096]'}>
                    1. Play full bonus ({eligibility.total_wagered} / {eligibility.joining_bonus_received})
                  </span>
                  <span className="font-bold">{eligibility.wagerComplete ? '✓ Done' : `${eligibility.remaining_wager} left`}</span>
                </div>
                <div className="flex justify-between">
                  <span className={eligibility.depositComplete ? 'text-[#18b660]' : 'text-[#768096]'}>
                    2. First deposit ({eligibility.total_deposited} / {eligibility.min_first_deposit_for_withdraw})
                  </span>
                  <span className="font-bold">
                    {eligibility.depositComplete ? (
                      '✓ Done'
                    ) : (
                      <button type="button" onClick={() => setSubView('deposit')} className="text-[#f95959] underline">
                        Deposit Now
                      </button>
                    )}
                  </span>
                </div>
              </div>
            )}

            {/* 3-Column Wrap Method Grid */}
            <div className="grid grid-cols-3 gap-2">
              {WITHDRAW_METHODS.map((m) => {
                const active = withdrawMethod === m.id;
                return (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() => setWithdrawMethod(m.id)}
                    className={`h-[76px] rounded-[6px] p-2 flex flex-col items-center justify-center gap-1.5 transition shadow-[0_1px_6px_rgba(0,0,0,0.03)] ${
                      active ? 'text-white' : 'bg-white text-[#1e2637]'
                    }`}
                    style={active ? { background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' } : undefined}
                  >
                    <img src={m.img} alt={m.id} className="w-8 h-8 object-contain" />
                    <span className="text-[11px] leading-tight">{m.id}</span>
                  </button>
                );
              })}
            </div>

            {/* Beneficiary Add Card */}
            <div className="bg-white rounded-[10px] p-4 flex flex-col items-center justify-center gap-2 shadow-[0_1px_6px_rgba(0,0,0,0.02)]">
              {withdrawMethod === 'BANK CARD' && savedBank ? (
                <div className="w-full flex items-center justify-between text-left">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-[8px] bg-rose-50 text-[#f95959] flex items-center justify-center shrink-0">
                      <Landmark className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[13px] font-bold text-[#1e2637]">{savedBank.bank}</div>
                      <div className="text-[11px] text-[#768096]">
                        {savedBank.name} • ****{String(savedBank.accountNumber).slice(-4)} ({savedBank.ifsc})
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubView('add_bank')}
                    className="text-[12px] text-[#f95959] font-medium"
                  >
                    Edit
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (withdrawMethod === 'BANK CARD') setSubView('add_bank');
                      else setShowBeneficiaryForm((v) => !v);
                    }}
                    className="flex flex-col items-center gap-2"
                  >
                    <img src="https://91appte.com/assets/png/add-1ad7f3f5.webp" alt="Add" className="w-10 h-10 object-contain" />
                    <span className="text-[13px] text-[#768096]">{activeWithdrawMeta.addLabel}</span>
                  </button>
                  {activeWithdrawMeta.needsNotice && !payoutDetails && (
                    <div className="text-[11px] text-[#f95959] text-center">
                      Need to add beneficiary information to be able to withdraw money
                    </div>
                  )}
                  {withdrawMethod !== 'BANK CARD' && (showBeneficiaryForm || payoutDetails) && (
                    <input
                      type="text"
                      required
                      value={payoutDetails}
                      onChange={(e) => setPayoutDetails(e.target.value)}
                      placeholder={`Enter ${withdrawMethod} details (UPI / Address)`}
                      className="w-full mt-1 px-3.5 h-[38px] rounded-[8px] bg-[#f7f8ff] border border-[#e8e8ee] text-[13px] text-[#1e2637] outline-none"
                    />
                  )}
                </>
              )}
            </div>

            {/* Amount & Rules Card */}
            <div className="bg-white rounded-[10px] p-4 space-y-3 shadow-[0_1px_6px_rgba(0,0,0,0.02)]">
              {withdrawMethod === 'USDT' && (
                <div className="text-[13px] text-[#1e2637]">Select amount of USDT</div>
              )}
              <div className="flex items-center gap-2 bg-[#f7f8ff] rounded-full px-3.5 h-[42px]">
                <span className="text-[#f95959] font-bold text-[16px]">₹</span>
                <input
                  type="number"
                  required
                  min={100}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Please enter the amount"
                  className="flex-1 bg-transparent text-[14px] text-[#1e2637] outline-none placeholder:text-[#a8adb8]"
                />
              </div>

              <div className="flex items-center justify-between text-[12px]">
                <span className="text-[#768096]">
                  Withdrawable balance <span className="text-[#feaa57]">₹{Number(user?.coins || 0).toFixed(2)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setAmount(String(Math.floor(user?.coins || 0)))}
                  className="px-3.5 py-0.5 rounded-full border border-[#f95959] text-[#f95959] text-[12px]"
                >
                  All
                </button>
              </div>

              {withdrawMethod !== 'USDT' && (
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-[#768096]">Withdrawal amount received</span>
                  <span className="text-[#feaa57] font-medium">₹{amount ? Number(amount).toFixed(2) : '0.00'}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !amount || (eligibility && !eligibility.eligible)}
                className="w-[95%] mx-auto h-[40px] rounded-full text-white text-[15px] font-medium flex items-center justify-center disabled:bg-[#cfd4dc]"
                style={
                  amount && !submitting && !(eligibility && !eligibility.eligible)
                    ? { background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }
                    : { backgroundColor: '#cfd4dc' }
                }
              >
                {submitting ? 'Submitting...' : 'Withdraw'}
              </button>

              {/* Rules Box */}
              <div className="border border-[#ebedf0] rounded-[8px] p-3 space-y-1.5 text-[12px] text-[#768096] leading-relaxed">
                <p className="flex gap-2">
                  <span className="text-[#f95959]">◆</span>
                  <span>
                    Need to bet <span className="text-[#f95959]">₹{eligibility ? eligibility.remaining_wager.toFixed(2) : '0.00'}</span> to be able to withdraw
                  </span>
                </p>
                <p className="flex gap-2">
                  <span className="text-[#f95959]">◆</span>
                  <span>Withdraw time <span className="text-[#f95959]">00:00-23:59</span></span>
                </p>
                <p className="flex gap-2">
                  <span className="text-[#f95959]">◆</span>
                  <span>Inday Remaining Withdrawal Times <span className="text-[#f95959]">{activeWithdrawMeta.times}</span></span>
                </p>
                <p className="flex gap-2">
                  <span className="text-[#f95959]">◆</span>
                  <span>Withdrawal amount range <span className="text-[#f95959]">{activeWithdrawMeta.range}</span></span>
                </p>
                <p className="flex gap-2">
                  <span className="text-[#f95959]">◆</span>
                  <span>Please confirm your beneficial account information before withdrawing. If your information is incorrect, our company will not be liable for the amount of loss.</span>
                </p>
              </div>
            </div>

            {/* Withdrawal History Preview */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2 text-[15px] text-[#1e2637]">
                <img src="/assets/icon-historyHead.svg" alt="" className="w-5 h-5 object-contain" />
                <span>Withdrawal history</span>
              </div>
              {withdrawTxs.length === 0 ? (
                <div className="py-5 flex flex-col items-center justify-center text-[#969799] text-xs">
                  <img src="/assets/icon-empty.svg" alt="" className="w-32 h-32 object-contain opacity-90" />
                  <span className="-mt-2 mb-3">No data</span>
                  <button
                    type="button"
                    onClick={() => setSubView('withdraw_history')}
                    className="w-full h-[38px] rounded-full border border-[#f95959] text-[#f95959] text-[14px]"
                  >
                    All history
                  </button>
                </div>
              ) : (
                withdrawTxs.slice(0, 3).map((tx) => (
                  <div key={tx.id} className="bg-white rounded-[8px] p-3 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-[#1e2637]">{tx.payment_method_name}</div>
                      <div className="text-[#768096] text-[11px]">{tx.reference_id}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-[#fb5b5b]">-₹{tx.amount}</div>
                      <div className="text-[10px] text-[#768096] capitalize">{tx.status}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </form>
        )}

        {/* ADD BANK ACCOUNT (#/wallet/Withdraw/AddBankCard) */}
        {subView === 'add_bank' && (() => {
          const BANKS = [
            'State Bank of India',
            'HDFC Bank',
            'ICICI Bank',
            'Axis Bank',
            'Kotak Mahindra Bank',
            'Punjab National Bank',
            'Bank of Baroda',
            'Canara Bank',
            'Union Bank of India',
            'IndusInd Bank',
            'Paytm Payments Bank',
            'Airtel Payments Bank'
          ];
          const canSave = bankForm.bank && bankForm.name.trim() && bankForm.accountNumber.trim() && bankForm.ifsc.trim();
          const saveBank = (e) => {
            e.preventDefault();
            if (!canSave) return;
            setSavedBank(bankForm);
            localStorage.setItem('saved_bank_account', JSON.stringify(bankForm));
            setPayoutDetails(`${bankForm.bank} | ${bankForm.name} | ${bankForm.accountNumber} | IFSC:${bankForm.ifsc} | ${bankForm.phone}`);
            addToast('Bank Added', 'Bank account bound successfully!', 'success');
            setSubView('withdraw');
          };
          return (
            <form onSubmit={saveBank} className="space-y-4 pb-10">
              {/* Warning Pill */}
              <div className="bg-white rounded-full px-3.5 py-2 flex items-start gap-2 text-[11px] text-[#f95959] shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>To ensure the safety of your funds, please bind your bank account</span>
              </div>

              {/* Choose a bank */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[13px] text-[#1e2637]">
                  <Landmark className="w-4 h-4 text-[#f95959]" />
                  <span>Choose a bank</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBankPicker((v) => !v)}
                  className="w-full h-[42px] rounded-[6px] px-3.5 text-white text-[14px] font-medium flex items-center justify-between"
                  style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
                >
                  <span>{bankForm.bank || 'Please select a bank'}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
                {showBankPicker && (
                  <div className="bg-white rounded-[8px] border border-[#eceef5] max-h-44 overflow-y-auto divide-y divide-[#f2f3f5] shadow-md">
                    {BANKS.map((b) => (
                      <button
                        type="button"
                        key={b}
                        onClick={() => {
                          setBankForm({ ...bankForm, bank: b });
                          setShowBankPicker(false);
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-[13px] text-[#1e2637] hover:bg-rose-50"
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Full recipient's name */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[13px] text-[#1e2637]">
                  <User className="w-4 h-4 text-[#f95959]" />
                  <span>Full recipient's name</span>
                </div>
                <input
                  type="text"
                  required
                  value={bankForm.name}
                  onChange={(e) => setBankForm({ ...bankForm, name: e.target.value })}
                  placeholder="Please enter the recipient's name"
                  className="w-full h-[42px] rounded-[6px] bg-white px-3.5 text-[13px] text-[#1e2637] outline-none placeholder:text-[#b2b7c2]"
                />
              </div>

              {/* Bank account number */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[13px] text-[#1e2637]">
                  <CreditCard className="w-4 h-4 text-[#f95959]" />
                  <span>Bank account number</span>
                </div>
                <input
                  type="text"
                  required
                  value={bankForm.accountNumber}
                  onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
                  placeholder="Please enter your bank account number"
                  className="w-full h-[42px] rounded-[6px] bg-white px-3.5 text-[13px] text-[#1e2637] outline-none placeholder:text-[#b2b7c2]"
                />
              </div>

              {/* Phone number */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[13px] text-[#1e2637]">
                  <Smartphone className="w-4 h-4 text-[#f95959]" />
                  <span>Phone number</span>
                </div>
                <input
                  type="tel"
                  value={bankForm.phone}
                  onChange={(e) => setBankForm({ ...bankForm, phone: e.target.value })}
                  placeholder="Please enter your phone number"
                  className="w-full h-[42px] rounded-[6px] bg-white px-3.5 text-[13px] text-[#1e2637] outline-none placeholder:text-[#b2b7c2]"
                />
              </div>

              {/* Mail */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[13px] text-[#1e2637]">
                  <Mail className="w-4 h-4 text-[#1e2637]" />
                  <span>Mail</span>
                </div>
                <input
                  type="email"
                  value={bankForm.email}
                  onChange={(e) => setBankForm({ ...bankForm, email: e.target.value })}
                  placeholder="please input your email"
                  className="w-full h-[42px] rounded-[6px] bg-white px-3.5 text-[13px] text-[#1e2637] outline-none placeholder:text-[#b2b7c2]"
                />
              </div>

              {/* IFSC code */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[13px] text-[#1e2637]">
                  <KeyRound className="w-4 h-4 text-[#f95959]" />
                  <span>IFSC code</span>
                </div>
                <input
                  type="text"
                  required
                  value={bankForm.ifsc}
                  onChange={(e) => setBankForm({ ...bankForm, ifsc: e.target.value.toUpperCase() })}
                  placeholder="Please enterIFSC code"
                  className="w-full h-[42px] rounded-[6px] bg-white px-3.5 text-[13px] text-[#1e2637] outline-none placeholder:text-[#b2b7c2]"
                />
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={!canSave}
                  className="w-full h-[42px] rounded-full text-white text-[15px] font-bold tracking-[0.25em] disabled:bg-[#cfd4dc]"
                  style={canSave ? { background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' } : { backgroundColor: '#cfd4dc' }}
                >
                  Save
                </button>
              </div>
            </form>
          );
        })()}

        {/* HISTORY (#/wallet/TransAction, #/wallet/RechargeHistory, #/wallet/WithdrawHistory) */}
        {isHistoryView && (
          <div className="space-y-3">
            {(subView === 'deposit_history' || subView === 'withdraw_history') && (
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {(subView === 'deposit_history'
                  ? ['All', 'Wake UP-APP', 'WALLET', 'USDT']
                  : ['All', 'BANK CARD', 'USDT', 'UPI', 'C2C-Wallet']
                ).map((tab) => {
                  const active = historyFilter === tab;
                  return (
                    <button
                      key={tab}
                      onClick={() => setHistoryFilter(tab)}
                      className={`h-[38px] px-4 rounded-[6px] text-[12px] shrink-0 flex items-center gap-1.5 shadow-[0_1px_4px_rgba(0,0,0,0.03)] ${
                        active ? 'text-white' : 'bg-white text-[#768096]'
                      }`}
                      style={active ? { background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' } : undefined}
                    >
                      {tab === 'All' && <img src="/assets/icon-all.svg" alt="" className="w-4 h-4 object-contain" />}
                      <span>{tab}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-white rounded-[6px] h-[38px] px-3 flex items-center justify-between text-[13px] text-[#768096]">
                <span>All</span>
                <ChevronDown className="w-4 h-4" />
              </div>
              <div className="bg-white rounded-[6px] h-[38px] px-3 flex items-center justify-between text-[13px] text-[#768096]">
                <span>Choose a date</span>
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center text-[#969799] text-xs">
                <img src="/assets/icon-empty.svg" alt="" className="w-40 h-40 object-contain opacity-90" />
                <span className="-mt-2">No data</span>
              </div>
            ) : (
              filteredTransactions.map((tx) => (
                <div key={tx.id} className="bg-white rounded-[8px] p-3.5 flex items-center justify-between shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[14px] font-medium text-[#1e2637] capitalize">{tx.type.replace('_', ' ')}</span>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold ${
                          tx.status === 'approved'
                            ? 'bg-emerald-50 text-[#18b660]'
                            : tx.status === 'rejected'
                            ? 'bg-rose-50 text-[#fb5b5b]'
                            : 'bg-amber-50 text-[#ff9c19]'
                        }`}
                      >
                        {tx.status === 'approved' && <CheckCircle2 className="w-3 h-3" />}
                        {tx.status === 'rejected' && <XCircle className="w-3 h-3" />}
                        {tx.status === 'pending' && <Clock className="w-3 h-3" />}
                        {tx.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#768096] mt-0.5">{tx.payment_method_name} • {tx.reference_id}</div>
                  </div>
                  <div className={`font-bold text-[15px] ${tx.type === 'withdraw' ? 'text-[#fb5b5b]' : 'text-[#18b660]'}`}>
                    {tx.type === 'withdraw' ? '-' : '+'}₹{tx.amount}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
