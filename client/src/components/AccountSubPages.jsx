import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronDown, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const VIP_LEVELS = [
  { level: 1, exp: 3000, up: 60, monthly: 30, rebate: '0.05%', bg: 'linear-gradient(125deg, #98a9cb 0%, #6f81a8 100%)', icon: 'https://91appte.com/assets/png/1-1fca7935.webp' },
  { level: 2, exp: 30000, up: 180, monthly: 90, rebate: '0.10%', bg: 'linear-gradient(125deg, #f8b373 0%, #e07d44 100%)', icon: 'https://91appte.com/assets/png/2-fcf77958.webp' },
  { level: 3, exp: 400000, up: 690, monthly: 290, rebate: '0.15%', bg: 'linear-gradient(125deg, #f97e7e 0%, #dd4b55 100%)', icon: 'https://91appte.com/assets/png/1-1fca7935.webp' },
  { level: 4, exp: 4000000, up: 1690, monthly: 690, rebate: '0.20%', bg: 'linear-gradient(125deg, #6dc1f2 0%, #3d87d6 100%)', icon: 'https://91appte.com/assets/png/1-1fca7935.webp' },
  { level: 5, exp: 20000000, up: 6900, monthly: 1690, rebate: '0.25%', bg: 'linear-gradient(125deg, #b87cf5 0%, #7d4ad9 100%)', icon: 'https://91appte.com/assets/png/1-1fca7935.webp' }
];

const VIP_RULES = [
  { title: 'Upgrade standard', body: "The IP member's experience points (valid bet amount) that meet the requirements of the corresponding rank will be promoted to the corresponding VIP level, the member's VIP data statistics period starts from 00:00:00 days VIP system launched.VIP level calculation is refreshed every 10 minutes! The corresponding experience level is calculated according to valid odds 1:1 !" },
  { title: 'Upgrade order', body: 'The VIP level that meets the corresponding requirements can be promoted by one level every day, but the VIP level cannot be promoted by leapfrogging.' },
  { title: 'Level maintenance', body: 'VIP members need to complete the maintenance requirements of the corresponding level within 30 days after the "VIP level change"; if the promotion is completed during this period, the maintenance requirements will be calculated according to the current level.' },
  { title: 'Downgrade standard', body: 'If a VIP member fails to complete the corresponding level maintenance requirements within 30 days, the system will automatically deduct the experience points corresponding to the level. If the corresponding experience points are insufficient, the level will be downgraded, and the corresponding discounts will be adjusted to the downgraded level accordingly.' },
  { title: 'Upgrade Bonus', body: 'The upgrade benefits can be claimed on the VIP page after the member reaches the VIP membership level, and each VIP member can only get the upgrade reward of each level once.' },
  { title: 'Monthly reward', body: 'VIP members can earn the highest level of VIP rewards once a month.Can only be received once a month. Prizes cannot be accumulated. And any unclaimed rewards will be refreshed on the next settlement day. When receiving the highest level of monthly rewards this month Monthly Rewards earned in this month will be deducted e.g. when VIP1 earns 500 and upgrades to VIP2 to receive monthly rewards 500 will be deducted.' },
  { title: 'Real-time rebate', body: 'The higher the VIP level, the higher the return rate, all the games are calculated in real time and can be self-claimed!' },
  { title: 'Safe', body: 'VIP members who have reached the corresponding level will get additional benefits on safe deposit based on the member\'s VIP level.' }
];

export default function AccountSubPages({
  page,
  onBack,
  bets = [],
  notifications = [],
  promoCode,
  setPromoCode,
  handleRedeemPromo,
  redeeming,
  promoHistory = []
}) {
  const { user, addToast } = useAuth();
  const [vipLevelIdx, setVipLevelIdx] = useState(0);
  const [vipTab, setVipTab] = useState('history'); // 'history' | 'rules'
  const [betCat, setBetCat] = useState('Lottery');
  const [statsTab, setStatsTab] = useState('Today');
  const [lang, setLang] = useState('en');
  const [feedbackText, setFeedbackText] = useState('');
  const [csIssue, setCsIssue] = useState(null);
  const [csNote, setCsNote] = useState('');
  const [csTickets, setCsTickets] = useState([]);

  const uid = user?.id ? 75180 + user.id : 75181;
  const activeVip = VIP_LEVELS[vipLevelIdx];
  const userExp = Math.floor(Number(user?.total_wagered || 0));

  const renderWhiteNavbar = (title) => (
    <div className="bg-white text-[#1e2637] px-3 h-[46px] flex items-center justify-between sticky top-0 z-30">
      <button onClick={onBack} className="w-10 flex items-center justify-start">
        <ChevronLeft className="w-5 h-5" />
      </button>
      <div className="text-[17px] font-normal">{title}</div>
      <div className="w-10" />
    </div>
  );

  // 1. VIP (#/vip)
  if (page === 'vip') {
    const pct = Math.min(100, Math.round((userExp / activeVip.exp) * 100));
    return (
      <div className="app-shell pb-20 bg-[#f7f8ff] min-h-screen">
        <div
          className="text-white px-4 pt-3 pb-16"
          style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
        >
          <div className="flex items-center justify-between h-9">
            <button onClick={onBack} className="w-8 flex items-center justify-start">
              <ChevronLeft className="w-6 h-6" />
            </button>
            <div className="text-[18px] font-normal">VIP</div>
            <div className="w-8" />
          </div>
          <div className="flex items-center gap-3.5 mt-4">
            <img
              src="https://91appte.com/assets/png/1-a6662edb.webp"
              alt="Avatar"
              className="w-[70px] h-[70px] rounded-full object-cover shrink-0"
            />
            <div className="space-y-1.5">
              <img src="https://91appte.com/assets/png/0-78e1ab02.webp" alt="VIP0" className="w-[53px] h-[23px] object-contain" />
              <div className="text-[15px]">{user?.username}</div>
            </div>
          </div>
        </div>

        <div className="px-3 -mt-9 space-y-3">
          {/* Stats Row */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white rounded-[8px] py-3 text-center shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
              <div className="text-[16px] text-[#f95959] font-medium">{userExp} EXP</div>
              <div className="text-[12px] text-[#768096] mt-0.5">My experience</div>
            </div>
            <div className="bg-white rounded-[8px] py-3 text-center shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
              <div className="text-[16px] text-[#1e2637] font-bold">21 Days</div>
              <div className="text-[12px] text-[#768096] mt-0.5">Payout time</div>
            </div>
          </div>

          {/* Tip */}
          <div className="border border-[#e3e5ec] rounded-[6px] py-2 px-3 text-center text-[11px] text-[#768096] bg-[#f7f8ff]">
            VIP level rewards are settled at 2:00 am on the 1st of every month
          </div>

          {/* VIP Level Card Selector */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {VIP_LEVELS.map((v, idx) => (
              <button
                key={v.level}
                onClick={() => setVipLevelIdx(idx)}
                className={`px-3 py-1 rounded-full text-xs shrink-0 ${
                  idx === vipLevelIdx ? 'text-white font-bold' : 'bg-white text-[#768096]'
                }`}
                style={idx === vipLevelIdx ? { background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' } : undefined}
              >
                VIP{v.level}
              </button>
            ))}
          </div>

          <div
            className="rounded-[12px] p-4 text-white relative overflow-hidden shadow-sm"
            style={{ background: activeVip.bg }}
          >
            <img src={activeVip.icon} alt="" className="w-16 h-16 object-contain absolute right-3 top-2" />
            <div className="flex items-center gap-2">
              <img src="https://91appte.com/assets/png/1-d951dc6d.webp" alt="" className="w-5 h-5 object-contain" />
              <span className="text-[20px] font-bold italic">VIP{activeVip.level}</span>
              <span className="inline-flex items-center gap-1 text-[11px] opacity-90 ml-1">
                <img src="https://91appte.com/assets/png/ununlocked-b5a4c7d0.webp" alt="" className="w-3.5 h-3.5 object-contain" />
                Not open yet
              </span>
            </div>
            <div className="text-[12px] mt-1.5 opacity-95">Upgrading VIP{activeVip.level} requires {activeVip.exp}EXP</div>
            <div className="inline-block border border-white/60 rounded-[4px] px-2 py-0.5 text-[11px] mt-2">
              Bet ₹1=1EXP
            </div>
            <div className="mt-4">
              <div className="w-full h-2 rounded-full bg-black/15 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${pct}%`, background: 'linear-gradient(#fffce7 0%, #ffc821 100%)' }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] mt-1.5 opacity-95">
                <span>{userExp}/{activeVip.exp}</span>
                <span>{Math.max(0, activeVip.exp - userExp)} EXP can be leveled up</span>
              </div>
            </div>
          </div>

          {/* Benefits Level Card */}
          <div className="bg-white rounded-[10px] p-4 space-y-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
            <div className="flex items-center gap-2 pb-2 border-b border-[#f2f3f5]">
              <img src="/assets/icon-diamond.svg" alt="" className="w-5 h-5 object-contain" />
              <span className="text-[16px] text-[#1e2637] font-medium">VIP{activeVip.level} Benefits level</span>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[10px] bg-rose-50 flex items-center justify-center shrink-0">
                  <img src="https://91appte.com/assets/png/1-fd9896f4.webp" alt="" className="w-8 h-8 object-contain" />
                </div>
                <div>
                  <div className="text-[14px] text-[#1e2637]">Level up rewards</div>
                  <div className="text-[11px] text-[#768096]">Each account can only receive 1 time</div>
                </div>
              </div>
              <div className="space-y-1 text-right">
                <div className="px-2.5 py-0.5 rounded-[5px] border border-[#feaa57] text-[#feaa57] text-[12px] flex items-center gap-1 justify-end">
                  <img src="https://91appte.com/assets/png/gold-4a60a059.webp" alt="" className="w-3.5 h-3.5 object-contain" />
                  <span>{activeVip.up}</span>
                </div>
                <div className="px-2.5 py-0.5 rounded-[5px] border border-[#f95959] text-[#f95959] text-[12px] flex items-center gap-1 justify-end">
                  <img src="/assets/icon-love.svg" alt="" className="w-3.5 h-3.5 object-contain" />
                  <span>0</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[10px] bg-rose-50 flex items-center justify-center shrink-0">
                  <img src="https://91appte.com/assets/png/2-0a41a908.webp" alt="" className="w-8 h-8 object-contain" />
                </div>
                <div>
                  <div className="text-[14px] text-[#1e2637]">Monthly reward</div>
                  <div className="text-[11px] text-[#768096]">Each account can only receive 1 time per month</div>
                </div>
              </div>
              <div className="space-y-1 text-right">
                <div className="px-2.5 py-0.5 rounded-[5px] border border-[#feaa57] text-[#feaa57] text-[12px] flex items-center gap-1 justify-end">
                  <img src="https://91appte.com/assets/png/gold-4a60a059.webp" alt="" className="w-3.5 h-3.5 object-contain" />
                  <span>{activeVip.monthly}</span>
                </div>
                <div className="px-2.5 py-0.5 rounded-[5px] border border-[#f95959] text-[#f95959] text-[12px] flex items-center gap-1 justify-end">
                  <img src="/assets/icon-love.svg" alt="" className="w-3.5 h-3.5 object-contain" />
                  <span>0</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[10px] bg-rose-50 flex items-center justify-center shrink-0">
                  <img src="https://91appte.com/assets/png/5-5e6a64b1.webp" alt="" className="w-8 h-8 object-contain" />
                </div>
                <div>
                  <div className="text-[14px] text-[#1e2637]">Rebate rate</div>
                  <div className="text-[11px] text-[#768096]">Increase income of rebate</div>
                </div>
              </div>
              <div className="px-2.5 py-0.5 rounded-[5px] border border-[#f95959] text-[#f95959] text-[12px] flex items-center gap-1">
                <img src="/assets/icon-weal5.svg" alt="" className="w-3.5 h-3.5 object-contain" />
                <span>{activeVip.rebate}</span>
              </div>
            </div>
          </div>

          {/* History / Rules Tabs */}
          <div className="bg-white rounded-[10px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
            <div className="grid grid-cols-2 border-b border-[#f2f3f5]">
              <button
                onClick={() => setVipTab('history')}
                className={`py-3 text-[15px] relative ${vipTab === 'history' ? 'text-[#f95959] font-medium' : 'text-[#768096]'}`}
              >
                History
                {vipTab === 'history' && <span className="absolute bottom-0 left-1/4 right-1/4 h-[2px] bg-[#f95959]" />}
              </button>
              <button
                onClick={() => setVipTab('rules')}
                className={`py-3 text-[15px] relative ${vipTab === 'rules' ? 'text-[#f95959] font-medium' : 'text-[#768096]'}`}
              >
                Rules
                {vipTab === 'rules' && <span className="absolute bottom-0 left-1/4 right-1/4 h-[2px] bg-[#f95959]" />}
              </button>
            </div>

            {vipTab === 'history' ? (
              <div className="p-4 flex flex-col items-center">
                <img src="/assets/icon-empty.svg" alt="" className="w-36 h-36 object-contain" />
                <div className="text-xs text-[#969799] -mt-2 mb-4">No data</div>
                <button
                  onClick={() => addToast('VIP History', 'No VIP reward claims yet', 'info')}
                  className="w-full h-[38px] rounded-full text-white text-[14px]"
                  style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
                >
                  View All
                </button>
              </div>
            ) : (
              <div className="p-3 space-y-3 bg-[#f7f8ff]">
                <div className="text-center py-1">
                  <div className="text-[16px] font-bold text-[#f95959]">VIP privileges</div>
                  <div className="text-[12px] text-[#768096]">VIP rule description</div>
                </div>
                {VIP_RULES.map((r) => (
                  <div key={r.title} className="bg-white rounded-[10px] overflow-hidden shadow-[0_1px_4px_rgba(0,0,0,0.03)]">
                    <div
                      className="mx-auto w-44 py-1 text-center text-white text-[13px] font-medium rounded-b-[14px]"
                      style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
                    >
                      {r.title}
                    </div>
                    <p className="p-3 text-[12px] text-[#768096] leading-relaxed">{r.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 2. BET HISTORY (#/main/BetRecords)
  if (page === 'bet_history') {
    return (
      <div className="app-shell pb-20 bg-[#f7f8ff] min-h-screen">
        {renderWhiteNavbar('Bet history')}
        <div className="p-3 space-y-3">
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {['Lottery', 'Casino', 'Fishing', 'Rummy', 'Original', 'Slots'].map((c) => {
              const active = betCat === c;
              return (
                <button
                  key={c}
                  onClick={() => setBetCat(c)}
                  className={`px-4 h-[40px] rounded-[6px] text-[12px] shrink-0 shadow-[0_1px_4px_rgba(0,0,0,0.03)] ${
                    active ? 'text-white font-medium' : 'bg-white text-[#768096]'
                  }`}
                  style={active ? { background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' } : undefined}
                >
                  {c}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white rounded-[6px] h-[38px] px-3 flex items-center justify-between text-[13px] text-[#768096]">
              <span>Win Go</span>
              <ChevronDown className="w-4 h-4" />
            </div>
            <div className="bg-white rounded-[6px] h-[38px] px-3 flex items-center justify-between text-[13px] text-[#768096]">
              <span>Choose a date</span>
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>
          {bets.length === 0 ? (
            <div className="py-12 flex flex-col items-center text-[#969799] text-xs">
              <img src="/assets/icon-empty.svg" alt="" className="w-40 h-40 object-contain" />
              <span className="-mt-2">No data</span>
            </div>
          ) : (
            bets.map((b) => (
              <div key={b.id} className="bg-white rounded-[8px] p-3.5 flex items-center justify-between text-xs shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
                <div>
                  <div className="font-bold text-[#1e2637] uppercase">{b.game_key.replace('_', ' ')}</div>
                  <div className="text-[#768096] font-mono text-[11px]">{b.round_code} • Stake: ₹{b.bet_amount}</div>
                </div>
                <div className={`font-bold text-sm ${b.status === 'won' ? 'text-[#18b660]' : 'text-[#fb5b5b]'}`}>
                  {b.status === 'won' ? `+₹${b.payout}` : `-₹${b.bet_amount}`}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // 3. NOTIFICATION (#/home/Messages)
  if (page === 'notifications') {
    const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
    return (
      <div className="app-shell pb-20 bg-[#f7f8ff] min-h-screen">
        {renderWhiteNavbar('Notification')}
        <div className="p-3 space-y-2.5">
          <div className="bg-white rounded-[8px] p-3.5 space-y-1.5 shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[14px] font-bold text-[#1e2637]">
                <img src="/assets/icon-notification.svg" alt="" className="w-5 h-5 object-contain" />
                <span>LOGIN NOTIFICATION</span>
              </div>
              <img src="/assets/icon-messageGarbage.svg" alt="" className="w-4 h-4 object-contain" />
            </div>
            <div className="text-[11px] text-[#969799]">{nowStr}</div>
            <p className="text-[12px] text-[#768096] leading-relaxed">
              Your account has just been logged in at {nowStr}. If you have any questions, please contact online customer service for consultation! I wish you happy gaming and lots of profits!
            </p>
          </div>

          {notifications.map((n) => (
            <div key={n.id} className="bg-white rounded-[8px] p-3.5 space-y-1.5 shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[14px] font-bold text-[#1e2637]">
                  <img src="/assets/icon-notification.svg" alt="" className="w-5 h-5 object-contain" />
                  <span>{n.title}</span>
                </div>
                <img src="/assets/icon-messageGarbage.svg" alt="" className="w-4 h-4 object-contain" />
              </div>
              <div className="text-[11px] text-[#969799]">{n.created_at}</div>
              <p className="text-[12px] text-[#768096] leading-relaxed">{n.message}</p>
            </div>
          ))}
          <div className="text-center text-[12px] text-[#969799] py-3">No more</div>
        </div>
      </div>
    );
  }

  // 4. GIFTS (#/main/RedeemGift)
  if (page === 'gifts') {
    return (
      <div className="app-shell pb-20 bg-[#f7f8ff] min-h-screen">
        {renderWhiteNavbar('Gift')}
        <img src="https://91appte.com/assets/png/gift-a8f321e1.webp" alt="Gift" className="w-full h-44 object-cover" />
        <div className="p-3 space-y-3">
          <form onSubmit={handleRedeemPromo} className="bg-white rounded-[10px] p-4 space-y-3 shadow-[0_1px_6px_rgba(0,0,0,0.03)]">
            <div className="text-[13px] text-[#768096]">Hi</div>
            <div className="text-[13px] text-[#768096] -mt-2">We have a gift for you</div>
            <div className="text-[14px] text-[#1e2637] pt-1">Please enter the gift code below</div>
            <input
              type="text"
              required
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value)}
              placeholder="Please enter gift code"
              className="w-full h-[40px] rounded-full bg-[#f7f8ff] px-4 text-[13px] text-[#1e2637] outline-none placeholder:text-[#a8adb8]"
            />
            <button
              type="submit"
              disabled={redeeming}
              className="w-full h-[40px] rounded-full text-white text-[15px]"
              style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
            >
              {redeeming ? 'Redeeming...' : 'Receive'}
            </button>
          </form>

          <div className="bg-white rounded-[10px] p-4 space-y-3 shadow-[0_1px_6px_rgba(0,0,0,0.03)]">
            <div className="flex items-center gap-2 text-[15px] text-[#1e2637]">
              <img src="/assets/icon-giftHistory.svg" alt="" className="w-5 h-5 object-contain" />
              <span>History</span>
            </div>
            {promoHistory.length === 0 ? (
              <div className="py-6 flex flex-col items-center text-[#969799] text-xs">
                <img src="/assets/icon-empty.svg" alt="" className="w-32 h-32 object-contain" />
                <span className="-mt-2">No data</span>
              </div>
            ) : (
              promoHistory.map((r) => (
                <div key={r.id} className="flex justify-between text-xs py-1.5 border-b border-[#f2f3f5] last:border-0">
                  <span className="font-mono font-bold text-[#1e2637]">{r.code}</span>
                  <span className="text-[#18b660] font-bold">+₹{r.amount}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  // 5. GAME STATISTICS (#/main/GameStats)
  if (page === 'game_stats') {
    return (
      <div className="app-shell pb-20 bg-[#f7f8ff] min-h-screen">
        {renderWhiteNavbar('Game statistics')}
        <div className="p-3 space-y-3">
          <div className="grid grid-cols-4 gap-2">
            {['Today', 'Yesterday', 'This week', 'This month'].map((t) => {
              const active = statsTab === t;
              return (
                <button
                  key={t}
                  onClick={() => setStatsTab(t)}
                  className={`h-[34px] rounded-full text-[12px] ${
                    active ? 'text-white font-bold' : 'bg-white text-[#768096]'
                  }`}
                  style={active ? { background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' } : undefined}
                >
                  {t}
                </button>
              );
            })}
          </div>
          <div className="bg-white rounded-[10px] py-6 text-center shadow-[0_1px_6px_rgba(0,0,0,0.03)]">
            <div className="text-[22px] font-bold text-[#feaa57]">₹{Number(user?.total_wagered || 0).toFixed(2)}</div>
            <div className="text-[13px] text-[#768096] mt-1">Total bet</div>
          </div>
          {bets.length === 0 && (
            <div className="py-10 flex flex-col items-center text-[#969799] text-xs">
              <img src="/assets/icon-empty.svg" alt="" className="w-36 h-36 object-contain" />
              <span className="-mt-2">No data</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 6. LANGUAGE (#/main/Language)
  if (page === 'language') {
    return (
      <div className="app-shell pb-20 bg-[#f7f8ff] min-h-screen">
        {renderWhiteNavbar('Language')}
        <div className="p-3 space-y-2.5">
          {[
            { id: 'en', label: 'English', img: 'https://91appte.com/assets/png/en-4c6eba8e.webp' },
            { id: 'hi', label: 'हिंदी', img: 'https://91appte.com/assets/png/hd-796a1d34.webp' }
          ].map((item) => {
            const active = lang === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setLang(item.id);
                  addToast('Language', `Language set to ${item.label}`, 'info');
                }}
                className={`w-full px-3.5 py-3.5 rounded-[10px] flex items-center justify-between ${
                  active ? 'bg-white shadow-[0_2px_10px_rgba(0,0,0,0.04)]' : 'bg-transparent'
                }`}
              >
                <span className="flex items-center gap-3 text-[15px] text-[#1e2637]">
                  <img src={item.img} alt="" className="w-7 h-7 rounded-full object-cover" />
                  <span>{item.label}</span>
                </span>
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                    active ? 'bg-[#f95959] border-[#f95959] text-white' : 'border-[#c8c9cc]'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 7. SETTINGS (#/main/SettingCenter)
  if (page === 'settings') {
    return (
      <div className="app-shell pb-20 bg-[#f7f8ff] min-h-screen">
        <div
          className="text-white px-3 pt-3 pb-24 rounded-b-[28px]"
          style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
        >
          <div className="flex items-center justify-between h-9">
            <button onClick={onBack} className="w-8 flex items-center justify-start">
              <ChevronLeft className="w-6 h-6" />
            </button>
            <div className="text-[18px] font-normal">Settings Center</div>
            <div className="w-8" />
          </div>
        </div>

        <div className="px-3 -mt-16 space-y-4">
          <div className="bg-white rounded-[10px] p-4 space-y-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between">
              <img src="https://91appte.com/assets/png/1-a6662edb.webp" alt="Avatar" className="w-16 h-16 rounded-full object-cover" />
              <button onClick={() => addToast('Avatar', 'Avatar updated', 'info')} className="flex items-center gap-1 text-[13px] text-[#768096]">
                <span>Change avatar</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[#f2f3f5] text-[14px]">
              <span className="text-[#768096]">Nickname</span>
              <span className="flex items-center gap-1 text-[#1e2637]">{user?.username} <ChevronRight className="w-4 h-4 text-[#969799]" /></span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[#f2f3f5] text-[14px]">
              <span className="text-[#768096]">UID</span>
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(String(uid));
                  addToast('Copied', 'UID copied', 'info');
                }}
                className="flex items-center gap-1.5 text-[#1e2637]"
              >
                <span>{uid}</span>
                <img src="/assets/icon-copy.svg" alt="" className="w-3.5 h-3.5 invert-[.4]" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[15px] font-medium text-[#1e2637] px-1">
            <span className="w-1 h-4 rounded-full bg-[#f95959]" />
            <span>Security information</span>
          </div>

          <div className="space-y-2.5">
            {[
              { label: 'Login password', right: 'Edit' },
              { label: 'Bind mailbox', right: 'to bind' },
              { label: 'Updated version', right: '1.0.9' }
            ].map((row) => (
              <button
                key={row.label}
                onClick={() => addToast(row.label, `${row.label} settings`, 'info')}
                className="w-full bg-white rounded-[10px] px-3.5 py-3.5 flex items-center justify-between shadow-[0_1px_4px_rgba(0,0,0,0.02)]"
              >
                <span className="flex items-center gap-2.5 text-[14px] text-[#1e2637]">
                  <span className="w-7 h-7 rounded-[8px] bg-rose-50 flex items-center justify-center">
                    <img src="/assets/icon-settingCenter.svg" alt="" className="w-4 h-4 object-contain" />
                  </span>
                  <span>{row.label}</span>
                </span>
                <span className="flex items-center gap-1 text-[13px] text-[#768096]">
                  <span>{row.right}</span>
                  <ChevronRight className="w-4 h-4 text-[#969799]" />
                </span>
              </button>
            ))}
          </div>

          <button
            onClick={() => addToast('Cache', 'All cache cleared', 'success')}
            className="w-full h-[40px] rounded-full text-[#1e2637] text-[14px] font-medium"
            style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
          >
            delete all cache
          </button>
        </div>
      </div>
    );
  }

  // 8. FEEDBACK (#/main/Feedback)
  if (page === 'feedback') {
    return (
      <div className="app-shell pb-20 bg-[#f7f8ff] min-h-screen">
        {renderWhiteNavbar('Feedback')}
        <div className="p-3 space-y-4">
          <div className="bg-white rounded-[10px] p-3.5 shadow-[0_1px_6px_rgba(0,0,0,0.03)]">
            <textarea
              rows={8}
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Welcome to feedback, please give feedback-please describe the problem in detail when providing feedback, preferably attach a screenshot of the problem you encountered, we will immediately process your feedback!"
              className="w-full text-[13px] text-[#1e2637] outline-none resize-none placeholder:text-[#a8adb8] leading-relaxed"
            />
          </div>
          <div className="text-center space-y-1">
            <div className="text-[14px] font-medium text-[#1e2637]">Send helpful feedback</div>
            <div className="text-[12px] text-[#768096]">Chance to win Mystery Rewards</div>
            <img src="https://91appte.com/assets/png/feedbackImg-b7a3bd03.webp" alt="" className="w-44 h-36 mx-auto object-contain mt-2" />
          </div>
          <button
            onClick={() => {
              addToast('Feedback', 'Thank you! Your feedback has been submitted.', 'success');
              setFeedbackText('');
            }}
            className="w-full h-[42px] rounded-full text-white text-[15px]"
            style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
          >
            Submit
          </button>
        </div>
      </div>
    );
  }

  // 9. ANNOUNCEMENT (#/main/Notification)
  if (page === 'announcement') {
    const items = [
      {
        title: 'About Recharge - 91APPET Notify',
        body: 'In order to avoid fund loss, please recharge through the official website platform. Do not transfer privately or trust unofficial agents.',
        date: '2026-03-01 12:00:00'
      },
      {
        title: 'About Withdrawal - 91APPET Notify',
        body: 'Please ensure your bank card / UPI / USDT address is bound accurately before submitting withdrawal requests. Withdrawals are processed 24/7.',
        date: '2026-03-01 10:00:00'
      }
    ];
    return (
      <div className="app-shell pb-20 bg-[#f7f8ff] min-h-screen">
        {renderWhiteNavbar('Announcement')}
        <div className="p-3 space-y-2.5">
          {items.map((a) => (
            <div key={a.title} className="bg-white rounded-[8px] p-3.5 space-y-1.5 shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
              <div className="flex items-center gap-2 text-[14px] font-bold text-[#1e2637]">
                <img src="/assets/icon-notificationIcon.svg" alt="" className="w-5 h-5 object-contain" />
                <span>{a.title}</span>
              </div>
              <p className="text-[12px] text-[#768096] leading-relaxed">{a.body}</p>
              <div className="text-[11px] text-[#969799]">{a.date}</div>
            </div>
          ))}
          <div className="text-center text-[12px] text-[#969799] py-3">No more</div>
        </div>
      </div>
    );
  }

  // 10. BEGINNER'S GUIDE (#/main/Guide)
  if (page === 'guide') {
    return (
      <div className="app-shell pb-20 bg-[#f7f8ff] min-h-screen">
        {renderWhiteNavbar("Beginner's Guide")}
        <div className="p-4 space-y-4 text-[13px] text-[#1e2637] leading-relaxed">
          <div>
            <h3 className="font-bold text-[14px] mb-1">1. How to register</h3>
            <p className="text-[#768096]">Fill your phone number, set your login password, enter an invitation code if you have one, and click Register to start playing.</p>
          </div>
          <div>
            <h3 className="font-bold text-[14px] mb-1">2. How to bet on the WINGO game</h3>
            <p className="text-[#768096]">Choose your Win Go interval (30sec, 1min, 3min, or 5min), select Green / Violet / Red, Big / Small, or a number 0–9, pick your bet amount, and confirm before the countdown ends.</p>
          </div>
          <div>
            <h3 className="font-bold text-[14px] mb-1">3. How to deposit</h3>
            <p className="text-[#768096]">Open Deposit from Home, Wallet, or Account, select a payment channel, enter the amount, complete payment, and submit your 12-digit UTR reference.</p>
          </div>
          <div>
            <h3 className="font-bold text-[14px] mb-1">4. How to Withdraw</h3>
            <p className="text-[#768096]">Open Withdraw, add your Bank Card, UPI, or USDT address, enter the withdrawal amount within the allowed range, and submit.</p>
          </div>
        </div>
      </div>
    );
  }

  // 10b. CUSTOMER SERVICE (Self-Service & Live Support)
  if (page === 'customer_service') {
    const SELF_SERVICE_ITEMS = [
      { id: 'Deposit Not Receive', icon: '/assets/icon-customer1.svg', hint: 'Provide your Order ID, UTR number, and deposit amount.' },
      { id: 'Withdrawal Problem', icon: '/assets/icon-customer_2.svg', hint: 'Provide your Withdrawal Order ID and bank/UPI details.' },
      { id: 'Change ID Login Password', icon: '/assets/icon-customerPublic.svg', hint: 'Verify your registered phone number to reset password.' },
      { id: 'Change Bank Name / IFSC', icon: '/assets/icon-customer_b.svg', hint: 'Enter your current bank account and corrected IFSC.' },
      { id: 'Delete Withdraw Bank Account', icon: '/assets/icon-icon_customer3.svg', hint: 'Submit request to unbind your old bank card or UPI.' },
      { id: 'Game Problems / Other', icon: '/assets/icon-p3Service.svg', hint: 'Describe the game issue or round number.' }
    ];
    return (
      <div className="app-shell pb-20 bg-[#f7f8ff] min-h-screen">
        <div
          className="text-white px-3 pt-3 pb-14 rounded-b-[26px]"
          style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
        >
          <div className="flex items-center justify-between h-9">
            <button onClick={onBack} className="w-8 flex items-center justify-start">
              <ChevronLeft className="w-6 h-6" />
            </button>
            <div className="text-[18px] font-normal">Customer Service</div>
            <div className="w-8" />
          </div>
          <div className="flex items-center gap-3.5 mt-4 px-1">
            <img
              src="https://91appte.com/assets/png/icon_sevice-9f0c8455.webp"
              alt="Support"
              className="w-14 h-14 rounded-full object-cover border-2 border-white/80 shrink-0"
            />
            <div>
              <div className="text-[16px] font-medium">Hello, {user?.username || 'Member'}</div>
              <div className="text-[12px] opacity-90 mt-0.5">24/7 Self-Service & Online Customer Support</div>
            </div>
          </div>
        </div>

        <div className="px-3 -mt-8 space-y-3">
          {/* Self-Service Center Card */}
          <div className="bg-white rounded-[10px] p-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] space-y-2">
            <div className="flex items-center gap-2 text-[15px] font-medium text-[#1e2637] pb-2 border-b border-[#f2f3f5]">
              <img src="/assets/icon-serviceCenter.svg" alt="" className="w-5 h-5 object-contain" />
              <span>Self-Service Center</span>
            </div>
            <div className="divide-y divide-[#f2f3f5]">
              {SELF_SERVICE_ITEMS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setCsIssue(item)}
                  className="w-full py-3 flex items-center justify-between text-left"
                >
                  <span className="flex items-center gap-3 text-[14px] text-[#1e2637]">
                    <img src={item.icon} alt="" className="w-7 h-7 object-contain shrink-0" />
                    <span>{item.id}</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#969799]" />
                </button>
              ))}
            </div>
          </div>

          {/* Issue Form / Live Ticket */}
          <div className="bg-white rounded-[10px] p-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] space-y-3">
            <div className="text-[14px] font-medium text-[#1e2637]">
              {csIssue ? `Submit: ${csIssue.id}` : 'Online Customer Service'}
            </div>
            {csIssue && <div className="text-[12px] text-[#768096]">{csIssue.hint}</div>}
            <textarea
              rows={3}
              value={csNote}
              onChange={(e) => setCsNote(e.target.value)}
              placeholder="Describe your issue (e.g. Deposit UTR / Withdrawal ID / Account UID)..."
              className="w-full p-3 rounded-[8px] bg-[#f7f8ff] text-[13px] text-[#1e2637] outline-none resize-none placeholder:text-[#a8adb8]"
            />
            <button
              onClick={() => {
                if (!csNote.trim()) return addToast('Customer Service', 'Please enter your issue details first.', 'warning');
                setCsTickets((prev) => [
                  { id: Date.now(), type: csIssue?.id || 'General Inquiry', text: csNote.trim(), time: new Date().toLocaleTimeString() },
                  ...prev
                ]);
                setCsNote('');
                addToast('Ticket Submitted', 'Support agent received your request and will respond shortly.', 'success');
              }}
              className="w-full h-[40px] rounded-full text-white text-[14px] font-medium"
              style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
            >
              Submit to Customer Service
            </button>
          </div>

          {csTickets.length > 0 && (
            <div className="bg-white rounded-[10px] p-3.5 space-y-2 shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
              <div className="text-[13px] font-medium text-[#1e2637]">Recent Support Tickets</div>
              {csTickets.map((t) => (
                <div key={t.id} className="p-2.5 rounded-[8px] bg-[#f7f8ff] text-xs space-y-0.5">
                  <div className="flex justify-between font-bold text-[#1e2637]">
                    <span>{t.type}</span>
                    <span className="text-[#18b660]">Processing • {t.time}</span>
                  </div>
                  <div className="text-[#768096]">{t.text}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 11. ABOUT US (#/main/About)
  return (
    <div className="app-shell pb-20 bg-[#f7f8ff] min-h-screen">
      <div
        className="text-white px-3 h-[46px] flex items-center justify-between sticky top-0 z-30"
        style={{ background: 'linear-gradient(90deg, #f95959 0%, #ff9a8e 100%)' }}
      >
        <button onClick={onBack} className="w-10 flex items-center justify-start">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="text-[17px] font-normal">About us</div>
        <div className="w-10" />
      </div>
      <img src="https://91appte.com/assets/png/aboutBg-2e4b25ca.webp" alt="About us" className="w-full h-44 object-cover" />
      <div className="p-3 space-y-2.5">
        <button
          onClick={() => addToast('Confidentiality Agreement', 'All user data and transactions are encrypted.', 'info')}
          className="w-full bg-white rounded-[8px] px-3.5 py-3.5 flex items-center justify-between shadow-[0_1px_4px_rgba(0,0,0,0.02)]"
        >
          <span className="flex items-center gap-2.5 text-[14px] text-[#1e2637]">
            <img src="/assets/icon-privacyIcon.svg" alt="" className="w-6 h-6 object-contain" />
            <span>Confidentiality Agreement</span>
          </span>
          <ChevronRight className="w-4 h-4 text-[#969799]" />
        </button>
        <button
          onClick={() => addToast('Risk Disclosure Agreement', 'Play responsibly and within your budget.', 'info')}
          className="w-full bg-white rounded-[8px] px-3.5 py-3.5 flex items-center justify-between shadow-[0_1px_4px_rgba(0,0,0,0.02)]"
        >
          <span className="flex items-center gap-2.5 text-[14px] text-[#1e2637]">
            <img src="/assets/icon-riskProtocal.svg" alt="" className="w-6 h-6 object-contain" />
            <span>Risk Disclosure Agreement</span>
          </span>
          <ChevronRight className="w-4 h-4 text-[#969799]" />
        </button>
      </div>
    </div>
  );
}
