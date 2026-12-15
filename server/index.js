import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { Server } from 'socket.io';
import { db, initDatabase, getPlatformSettings, setPlatformSetting } from './db.js';
import { requireAuth, requireAdmin, signToken, verifyToken } from './middleware/auth.js';
import {
  getGameConfig,
  resolveColorPredictionResult,
  calcColorPredictionPayout,
  resolveCrashPoint,
  calcMinesMultiplier,
  shouldMineHit,
  resolveDiceRoll,
  resolveSpinWheel,
  resolveRouletteNumber,
  calcRoulettePayout,
  ROULETTE_REDS,
  resolveK3,
  calcK3Payout,
  resolve5D,
  calc5DPayout,
  resolveMotoRace,
  calcMotoRacePayout
} from './gameEngine.js';

await initDatabase();

process.on('unhandledRejection', (err) => {
  console.error('Unhandled promise rejection:', err?.message || err);
});

const allowedOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean)
  : '*';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true
  }
});

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, status: 'live', time: new Date().toISOString() });
});

// ============================================================================
// Socket.IO Authentication & Rooms
// ============================================================================
io.on('connection', (socket) => {
  socket.on('authenticate', (token) => {
    try {
      const decoded = verifyToken(token);
      socket.join(`user:${decoded.id}`);
      if (decoded.role === 'admin') {
        socket.join('admin');
      }
      socket.emit('authenticated', { userId: decoded.id, role: decoded.role });
    } catch {
      // Ignore invalid socket token
    }
  });
});

async function emitWalletUpdate(userId) {
  const row = (await db.get('SELECT coins FROM users WHERE id = ?', [userId]));
  if (row) {
    io.to(`user:${userId}`).emit('wallet:update', { coins: row.coins });
  }
}

async function createNotification({ targetRole, targetUserId = null, type, title, message, meta = {} }) {
  const info = (await db.run('INSERT INTO notifications (target_role, target_user_id, type, title, message, meta_json) VALUES (?, ?, ?, ?, ?, ?)', [targetRole, targetUserId, type, title, message, JSON.stringify(meta)]));

  const notif = (await db.get('SELECT * FROM notifications WHERE id = ?', [info.lastInsertRowid]));
  if (targetRole === 'admin') {
    io.to('admin').emit('admin:notification', notif);
  } else if (targetUserId) {
    io.to(`user:${targetUserId}`).emit('user:notification', notif);
  }
  return notif;
}

// ============================================================================
// Auth Routes
// ============================================================================
app.post('/api/auth/register', async (req, res) => {
  const { username, email, phone, password, inviteCode } = req.body;
  if (!password || (!phone && !email && !username)) {
    return res.status(400).json({ error: 'Phone number or email and password are required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }
  const cleanPhone = phone ? String(phone).trim() : null;
  const cleanUser = username ? String(username).trim() : `MEM${Math.random().toString(36).slice(2, 9).toUpperCase()}`;
  const cleanEmail = email ? String(email).trim().toLowerCase() : `${cleanPhone || cleanUser}@91club.local`;

  const existing = (await db.get('SELECT id FROM users WHERE username = ? OR email = ? OR (phone IS NOT NULL AND phone = ?)', [cleanUser, cleanEmail, cleanPhone || '']));
  if (existing) {
    return res.status(409).json({ error: 'Account with this phone, username, or email already exists' });
  }

  const hash = bcrypt.hashSync(password, 10);
  const settings = await getPlatformSettings();
  const bonus = settings.joining_bonus_coins;
  const winRate = settings.new_user_win_rate;
  const myInviteCode = String(Math.floor(100000000000 + Math.random() * 900000000000));

  const info = (await db.run('INSERT INTO users (username, email, phone, invite_code, password_hash, role, coins, status, win_rate_override, joining_bonus_received) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [cleanUser, cleanEmail, cleanPhone, myInviteCode, hash, 'user', bonus, 'active', winRate, bonus]));

  if (inviteCode && String(inviteCode).trim()) {
    const cleanRef = String(inviteCode).trim().toUpperCase();
    const referrer = await db.get('SELECT id, username, invite_code FROM users WHERE UPPER(invite_code) = ?', [cleanRef]);
    if (referrer && referrer.id !== info.lastInsertRowid) {
      const refBonus = Number(settings.referral_bonus_coins ?? 50);
      await db.run(
        'INSERT INTO referrals (referrer_id, referred_user_id, referral_code, bonus_coins, status) VALUES (?, ?, ?, ?, ?)',
        [referrer.id, info.lastInsertRowid, cleanRef, refBonus, 'pending']
      );
      await createNotification({
        targetRole: 'admin',
        type: 'referral_pending',
        title: 'New Referral Pending Approval',
        message: `${cleanUser} registered using ${referrer.username}'s referral ID (${cleanRef})`,
        meta: { referrerId: referrer.id, referredUserId: info.lastInsertRowid, referralCode: cleanRef }
      });
    }
  }

  const user = (await db.get('SELECT id, username, email, phone, invite_code, role, coins, status, win_rate_override, max_bet, joining_bonus_received, total_wagered, total_deposited, created_at FROM users WHERE id = ?', [info.lastInsertRowid]));

  const token = signToken(user);
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', async (req, res) => {
  const { identifier, password } = req.body;
  if (!identifier || !password) {
    return res.status(400).json({ error: 'Phone/email and password are required' });
  }
  const clean = String(identifier).trim();
  const user = (await db.get('SELECT * FROM users WHERE username = ? OR email = ? OR phone = ?', [clean, clean.toLowerCase(), clean]));
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  if (user.status === 'banned') {
    return res.status(403).json({ error: 'Your account has been banned' });
  }

  const token = signToken(user);
  const { password_hash, ...safeUser } = user;
  res.json({ token, user: safeUser });
});

async function getWithdrawalEligibility(user) {
  const settings = await getPlatformSettings();
  const bonusRequired = Number(user.joining_bonus_received || 0);
  const wagered = Number(user.total_wagered || 0);
  const deposited = Number(user.total_deposited || 0);
  const minDeposit = Number(settings.min_first_deposit_for_withdraw || 0);

  const wagerComplete = wagered >= bonusRequired;
  const depositComplete = deposited >= minDeposit;
  return {
    joining_bonus_received: bonusRequired,
    total_wagered: wagered,
    remaining_wager: Math.max(0, bonusRequired - wagered),
    total_deposited: deposited,
    min_first_deposit_for_withdraw: minDeposit,
    remaining_deposit: Math.max(0, minDeposit - deposited),
    wagerComplete,
    depositComplete,
    eligible: wagerComplete && depositComplete
  };
}

app.get('/api/auth/me', requireAuth, async (req, res) => {
  res.json({ user: req.user, eligibility: await getWithdrawalEligibility(req.user) });
});

app.get('/api/wallet/eligibility', requireAuth, async (req, res) => {
  res.json({ eligibility: await getWithdrawalEligibility(req.user) });
});

// ============================================================================
// Public / User Routes: Payment Links, Wallet, Notifications, History
// ============================================================================
app.get('/api/payment-links', requireAuth, async (req, res) => {
  const links = (await db.all('SELECT * FROM payment_links WHERE is_active = 1 ORDER BY id DESC'));
  res.json({ links });
});

app.get('/api/games/configs', requireAuth, async (req, res) => {
  const rows = (await db.all('SELECT game_key, display_name, is_enabled, min_bet, max_bet, custom_params FROM game_configs'));
  const configs = rows.map((r) => ({
    ...r,
    is_enabled: Boolean(r.is_enabled),
    custom_params: r.custom_params ? JSON.parse(r.custom_params) : {}
  }));
  res.json({ configs });
});

app.post('/api/wallet/deposit', requireAuth, async (req, res) => {
  if (req.user.status === 'suspended') {
    return res.status(403).json({ error: 'Account suspended. Contact support.' });
  }
  const { amount, paymentMethodId, referenceId, userNote } = req.body;
  const amt = Number(amount);
  if (!amt || amt <= 0) {
    return res.status(400).json({ error: 'Enter a valid deposit amount' });
  }
  const method = (await db.get('SELECT * FROM payment_links WHERE id = ? AND is_active = 1', [paymentMethodId]));
  if (!method) {
    return res.status(404).json({ error: 'Selected payment method is not available' });
  }
  if (amt < method.min_amount || amt > method.max_amount) {
    return res.status(400).json({ error: `Amount must be between ${method.min_amount} and ${method.max_amount} coins` });
  }
  if (!referenceId || String(referenceId).trim().length < 4) {
    return res.status(400).json({ error: 'Please enter a valid UTR / Transaction Reference ID' });
  }

  const info = (await db.run(`
    INSERT INTO transactions (user_id, type, amount, payment_method_name, reference_id, payout_details, status)
    VALUES (?, 'deposit', ?, ?, ?, ?, 'pending')
  `, [req.user.id, amt, method.title, String(referenceId).trim(), String(userNote || '').trim()]));

  const tx = (await db.get('SELECT * FROM transactions WHERE id = ?', [info.lastInsertRowid]));

  await createNotification({
    targetRole: 'admin',
    type: 'deposit_request',
    title: 'New Deposit Request',
    message: `${req.user.username} requested +${amt} coins via ${method.title} (Ref: ${tx.reference_id})`,
    meta: { transactionId: tx.id, userId: req.user.id, username: req.user.username, amount: amt }
  });

  res.status(201).json({ transaction: tx, message: 'Deposit request submitted. Admin will verify and credit your coins.' });
});

app.post('/api/wallet/withdraw', requireAuth, async (req, res) => {
  if (req.user.status === 'suspended') {
    return res.status(403).json({ error: 'Account suspended. Contact support.' });
  }
  const elig = await getWithdrawalEligibility(req.user);
  if (!elig.wagerComplete) {
    return res.status(400).json({
      error: `Play your full joining bonus (${elig.joining_bonus_received} coins) first. Remaining to wager: ${elig.remaining_wager} coins.`
    });
  }
  if (!elig.depositComplete) {
    return res.status(400).json({
      error: `You must complete a first deposit of at least ${elig.min_first_deposit_for_withdraw} coins before withdrawing.`
    });
  }
  const { amount, payoutDetails, userNote } = req.body;
  const amt = Number(amount);
  if (!amt || amt < 100) {
    return res.status(400).json({ error: 'Minimum withdrawal is 100 coins' });
  }
  if (!payoutDetails || String(payoutDetails).trim().length < 5) {
    return res.status(400).json({ error: 'Please enter your UPI ID / Bank / Wallet details for payout' });
  }
  if (req.user.coins < amt) {
    return res.status(400).json({ error: 'Insufficient coin balance' });
  }

  // Deduct coins immediately into escrow
  (await db.run('UPDATE users SET coins = coins - ? WHERE id = ?', [amt, req.user.id]));
  const info = (await db.run(`
    INSERT INTO transactions (user_id, type, amount, payment_method_name, reference_id, payout_details, status)
    VALUES (?, 'withdraw', ?, 'User Payout', ?, ?, 'pending')
  `, [req.user.id, amt, String(payoutDetails).trim(), String(payoutDetails).trim()]));

  const tx = (await db.get('SELECT * FROM transactions WHERE id = ?', [info.lastInsertRowid]));
  await emitWalletUpdate(req.user.id);

  await createNotification({
    targetRole: 'admin',
    type: 'withdraw_request',
    title: 'New Withdrawal Request',
    message: `${req.user.username} requested withdrawal of ${amt} coins to ${tx.reference_id}`,
    meta: { transactionId: tx.id, userId: req.user.id, username: req.user.username, amount: amt }
  });

  res.status(201).json({ transaction: tx, message: 'Withdrawal request submitted for admin approval.' });
});

app.get('/api/wallet/transactions', requireAuth, async (req, res) => {
  const transactions = (await db.all('SELECT * FROM transactions WHERE user_id = ? ORDER BY id DESC LIMIT 50', [req.user.id]));
  res.json({ transactions });
});

app.get('/api/notifications', requireAuth, async (req, res) => {
  const notifications = (await db.all("SELECT * FROM notifications WHERE target_role = 'user' AND (target_user_id = ? OR target_user_id IS NULL) ORDER BY id DESC LIMIT 40", [req.user.id]));
  res.json({ notifications });
});

app.post('/api/notifications/read', requireAuth, async (req, res) => {
  (await db.run("UPDATE notifications SET is_read = 1 WHERE target_role = 'user' AND (target_user_id = ? OR target_user_id IS NULL)", [req.user.id]));
  res.json({ ok: true });
});

app.get('/api/games/history', requireAuth, async (req, res) => {
  const bets = (await db.all('SELECT * FROM bets WHERE user_id = ? ORDER BY id DESC LIMIT 50', [req.user.id]));
  res.json({ bets });
});

app.get('/api/games/rounds/:gameKey', requireAuth, async (req, res) => {
  const rounds = (await db.all('SELECT id, game_key, round_code, result_json, created_at FROM game_rounds WHERE game_key = ? ORDER BY id DESC LIMIT 20', [req.params.gameKey]));
  res.json({
    rounds: rounds.map((r) => ({ ...r, result: JSON.parse(r.result_json) }))
  });
});

// ============================================================================
// Helper: Validate Bet
// ============================================================================
async function validateAndDeductBet(user, gameKey, rawAmount) {
  if (user.status !== 'active') {
    return { error: 'Account is not active for betting', status: 403 };
  }
  const cfg = await getGameConfig(gameKey);
  if (!cfg || !cfg.is_enabled) {
    return { error: 'This game is currently disabled by Admin', status: 403 };
  }
  const amount = Number(rawAmount);
  if (!amount || amount <= 0 || Number.isNaN(amount)) {
    return { error: 'Invalid bet amount', status: 400 };
  }
  const effectiveMax = Math.min(cfg.max_bet, user.max_bet || cfg.max_bet);
  if (amount < cfg.min_bet || amount > effectiveMax) {
    return { error: `Bet must be between ${cfg.min_bet} and ${effectiveMax} coins`, status: 400 };
  }
  const freshUser = (await db.get('SELECT * FROM users WHERE id = ?', [user.id]));
  if (freshUser.role !== 'admin' && Number(freshUser.total_deposited || 0) <= 0) {
    return { error: 'Please recharge first to bet on any game.', code: 'RECHARGE_REQUIRED', status: 403 };
  }
  if (freshUser.coins < amount) {
    return { error: 'Insufficient coins. Please recharge to play.', code: 'RECHARGE_REQUIRED', status: 400 };
  }
  (await db.run('UPDATE users SET coins = coins - ?, total_wagered = total_wagered + ? WHERE id = ?', [amount, amount, user.id]));
  await emitWalletUpdate(user.id);
  return { cfg, amount, freshUser };
}

async function recordBet({ userId, gameKey, roundCode = '', betAmount, payout, choice, outcome, status }) {
  if (payout > 0) {
    (await db.run('UPDATE users SET coins = coins + ? WHERE id = ?', [payout, userId]));
    await emitWalletUpdate(userId);
  }
  const netProfit = Number((payout - betAmount).toFixed(2));
  (await db.run(`
    INSERT INTO bets (user_id, game_key, round_code, bet_amount, payout, net_profit, choice_json, outcome_json, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [userId, gameKey, roundCode, betAmount, payout, netProfit, JSON.stringify(choice), JSON.stringify(outcome), status]));
}

// ============================================================================
// Live Game 1: Color Prediction (Win Go 30s / 1Min / 3Min / 5Min) Engine Loop
// ============================================================================
const GAME_SERIES_CODES = {
  wingo_30s: '10005',
  wingo_1m: '10001',
  wingo_3m: '10002',
  wingo_5m: '10003',
  k3: '20001',
  '5d': '30001',
  trx_wingo: '40001',
  motorace: '50001',
  crash: '60001',
  mines: '70001',
  dice: '80001',
  wheel: '90001',
  roulette: '95001'
};

const dailySerialCounters = new Map();

function getISTComponents(date = new Date()) {
  const istMs = date.getTime() + 330 * 60 * 1000;
  const d = new Date(istMs);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hours = d.getUTCHours();
  const minutes = d.getUTCMinutes();
  const seconds = d.getUTCSeconds();
  return {
    ymd: `${yyyy}${mm}${dd}`,
    secsToday: hours * 3600 + minutes * 60 + seconds
  };
}

function getTimedPeriodInfo(seriesKey, durationSeconds, date = new Date()) {
  const gameCode = GAME_SERIES_CODES[seriesKey] || '10000';
  const { ymd, secsToday } = getISTComponents(date);
  const slot = Math.floor(secsToday / durationSeconds) + 1;
  const secondsLeft = durationSeconds - (secsToday % durationSeconds);
  return {
    roundCode: `${ymd}${gameCode}${String(slot).padStart(4, '0')}`,
    secondsLeft,
    slot
  };
}

function getPeriodCodeAtOffset(seriesKey, durationSeconds, stepsBack, baseDate = new Date()) {
  const targetDate = new Date(baseDate.getTime() - stepsBack * durationSeconds * 1000);
  return getTimedPeriodInfo(seriesKey, durationSeconds, targetDate).roundCode;
}

function getTodayYMD() {
  const { ymd } = getISTComponents(new Date());
  return { now: new Date(), ymd };
}

async function generateSeriesPeriod(seriesKey, durationSeconds = null) {
  if (durationSeconds) {
    return getTimedPeriodInfo(seriesKey, durationSeconds, new Date()).roundCode;
  }
  const gameCode = GAME_SERIES_CODES[seriesKey] || '10000';
  const { ymd } = getTodayYMD();
  const prefix = `${ymd}${gameCode}`;

  let current = dailySerialCounters.get(prefix);
  if (current === undefined) {
    const row = await db.get(
      'SELECT round_code FROM game_rounds WHERE round_code LIKE ? ORDER BY id DESC LIMIT 1',
      [`${prefix}%`]
    );
    if (row && row.round_code && row.round_code.startsWith(prefix)) {
      const tail = Number(row.round_code.slice(prefix.length));
      current = Number.isFinite(tail) ? tail : 0;
    } else {
      current = 0;
    }
  }
  const next = current + 1;
  dailySerialCounters.set(prefix, next);
  return `${prefix}${String(next).padStart(4, '0')}`;
}

const WINGO_VARIANTS = {
  '30s': 30,
  '1m': 60,
  '3m': 180,
  '5m': 300
};

const colorStates = Object.fromEntries(
  Object.entries(WINGO_VARIANTS).map(([v, dur]) => {
    const info = getTimedPeriodInfo(`wingo_${v}`, dur, new Date());
    return [
      v,
      {
        variant: v,
        duration: dur,
        roundCode: info.roundCode,
        secondsLeft: info.secondsLeft,
        bets: []
      }
    ];
  })
);

function startColorPredictionLoop() {
  let lastTickSec = Math.floor(Date.now() / 1000);
  setInterval(() => {
    const secNow = Math.floor(Date.now() / 1000);
    if (secNow === lastTickSec) return;
    lastTickSec = secNow;
    const now = new Date(secNow * 1000);

    for (const [v, st] of Object.entries(colorStates)) {
      const currentInfo = getTimedPeriodInfo(`wingo_${v}`, st.duration, now);

      if (currentInfo.roundCode !== st.roundCode) {
        const settledCode = st.roundCode;
        const settledBets = [...st.bets];
        st.roundCode = currentInfo.roundCode;
        st.secondsLeft = currentInfo.secondsLeft;
        st.bets = [];

        void (async () => {
          try {
            const result = await resolveColorPredictionResult(
              settledBets.map((b) => ({
                choice: { betType: b.betType, value: b.value },
                amount: b.amount,
                winRateOverride: b.winRateOverride
              })),
              v,
              settledCode
            );

            await db.run(
              'INSERT INTO game_rounds (game_key, round_code, result_json, source) VALUES (?, ?, ?, ?)',
              [`color_prediction_${v}`, settledCode, JSON.stringify(result), result.source]
            );

            for (const b of settledBets) {
              const payout = calcColorPredictionPayout(
                { betType: b.betType, value: b.value },
                b.amount,
                result.number,
                result.colors
              );
              const status = payout > 0 ? 'won' : 'lost';
              await recordBet({
                userId: b.userId,
                gameKey: 'color_prediction',
                roundCode: settledCode,
                betAmount: b.amount,
                payout,
                choice: { variant: v, betType: b.betType, value: b.value },
                outcome: result,
                status
              });
              io.to(`user:${b.userId}`).emit('color:settled', {
                variant: v,
                roundCode: settledCode,
                payout,
                betAmount: b.amount,
                status,
                result
              });
            }

            io.emit('color:result', {
              variant: v,
              roundCode: settledCode,
              ...result
            });
          } catch (err) {
            console.error(`WinGo ${v} settle error:`, err);
          }
        })();
      } else {
        st.secondsLeft = currentInfo.secondsLeft;
      }

      io.emit('color:tick', {
        variant: v,
        roundCode: st.roundCode,
        secondsLeft: st.secondsLeft,
        betsCount: st.bets.length
      });
    }
  }, 150);
}

async function getWingoHistoryPage(variant, page = 1, limit = 10) {
  const dur = WINGO_VARIANTS[variant] || 30;
  const safePage = Math.max(1, Math.min(1500, Number(page) || 1));
  const safeLimit = Math.max(1, Math.min(50, Number(limit) || 10));
  const startStep = (safePage - 1) * safeLimit + 1;
  const now = new Date();
  const codes = [];
  for (let i = 0; i < safeLimit; i++) {
    codes.push(getPeriodCodeAtOffset(`wingo_${variant}`, dur, startStep + i, now));
  }
  const placeholders = codes.map(() => '?').join(', ');
  const rows = await db.all(
    `SELECT round_code, result_json, created_at FROM game_rounds WHERE game_key IN (?, ?) AND round_code IN (${placeholders})`,
    [`color_prediction_${variant}`, variant === '30s' ? 'color_prediction' : `color_prediction_${variant}`, ...codes]
  );
  const byCode = new Map(rows.map((r) => [r.round_code, JSON.parse(r.result_json)]));
  const items = codes.map((code) => {
    const dbRes = byCode.get(code);
    if (dbRes) {
      return { round_code: code, result: dbRes };
    }
    const num = periodHashNumber(code, variant);
    return {
      round_code: code,
      result: { number: num, colors: getColorForWingoNumber(num), source: 'period_hash' }
    };
  });
  return {
    variant,
    page: safePage,
    totalPages: 1500,
    items
  };
}

app.get('/api/games/color/state', requireAuth, async (req, res) => {
  const variant = WINGO_VARIANTS[req.query.variant] ? req.query.variant : '30s';
  const st = colorStates[variant];
  const myBets = st.bets.filter((b) => b.userId === req.user.id);
  const hist = await getWingoHistoryPage(variant, 1, 20);

  res.json({
    variant,
    roundCode: st.roundCode,
    secondsLeft: st.secondsLeft,
    myBets,
    recent: hist.items,
    totalPages: 1500
  });
});

app.get('/api/games/color/history', requireAuth, async (req, res) => {
  const variant = WINGO_VARIANTS[req.query.variant] ? req.query.variant : '30s';
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 10);
  const data = await getWingoHistoryPage(variant, page, limit);
  res.json(data);
});

app.post('/api/games/color/bet', requireAuth, async (req, res) => {
  const variant = WINGO_VARIANTS[req.body.variant] ? req.body.variant : '30s';
  const st = colorStates[variant];
  if (st.secondsLeft <= 5) {
    return res.status(400).json({ error: 'Betting locked in last 5 seconds. Wait for next round.' });
  }
  const { betType, value, amount } = req.body;
  if (!['color', 'number', 'size'].includes(betType)) {
    return res.status(400).json({ error: 'Invalid bet type' });
  }
  const check = await validateAndDeductBet(req.user, 'color_prediction', amount);
  if (check.error) return res.status(check.status).json({ error: check.error, code: check.code });

  const bet = {
    userId: req.user.id,
    username: req.user.username,
    betType,
    value,
    amount: check.amount,
    winRateOverride: req.user.win_rate_override
  };
  st.bets.push(bet);

  res.json({
    ok: true,
    variant,
    roundCode: st.roundCode,
    bet
  });
});

// ============================================================================
// Live Game 2: Crash / Aviator Engine Loop
// ============================================================================
let crashState = {
  roundCode: await generateSeriesPeriod('crash'),
  phase: 'betting', // 'betting' | 'flying' | 'crashed'
  countdown: 8,
  multiplier: 1.0,
  crashPoint: 2.0,
  source: 'auto',
  bets: new Map() // userId -> { userId, username, amount, cashedOut, cashoutMultiplier, payout }
};

function startCrashLoop() {
  setInterval(async () => {
    if (crashState.phase === 'betting') {
      crashState.countdown -= 0.1;
      if (crashState.countdown <= 0) {
        const resolved = await resolveCrashPoint(Array.from(crashState.bets.values()));
        crashState.phase = 'flying';
        crashState.multiplier = 1.0;
        crashState.crashPoint = resolved.crashPoint;
        crashState.source = resolved.source;
      }
    } else if (crashState.phase === 'flying') {
      // Smooth exponential growth
      crashState.multiplier = Number((crashState.multiplier * 1.015 + 0.005).toFixed(2));

      // Process auto-cashouts before checking crash
      for (const [, b] of crashState.bets.entries()) {
        if (!b.cashedOut && b.autoCashout && crashState.multiplier >= b.autoCashout && b.autoCashout <= crashState.crashPoint) {
          b.cashedOut = true;
          b.cashoutMultiplier = Number(b.autoCashout.toFixed(2));
          b.payout = Number((b.amount * b.cashoutMultiplier).toFixed(2));
          await recordBet({
            userId: b.userId,
            gameKey: 'crash',
            roundCode: crashState.roundCode,
            betAmount: b.amount,
            payout: b.payout,
            choice: { slot: b.slot, cashoutAt: b.cashoutMultiplier, auto: true },
            outcome: { cashedOut: true, multiplier: b.cashoutMultiplier },
            status: 'won'
          });
          io.to(`user:${b.userId}`).emit('crash:cashout', { slot: b.slot, bet: b });
        }
      }

      if (crashState.multiplier >= crashState.crashPoint) {
        crashState.multiplier = crashState.crashPoint;
        crashState.phase = 'crashed';
        crashState.countdown = 3;

        (await db.run('INSERT INTO game_rounds (game_key, round_code, result_json, source) VALUES (?, ?, ?, ?)', ['crash', crashState.roundCode, JSON.stringify({ crashPoint: crashState.crashPoint }), crashState.source]));

        // Settle un-cashed bets as lost
        for (const [, b] of crashState.bets.entries()) {
          if (!b.cashedOut) {
            await recordBet({
              userId: b.userId,
              gameKey: 'crash',
              roundCode: crashState.roundCode,
              betAmount: b.amount,
              payout: 0,
              choice: { action: 'crash_bet', slot: b.slot },
              outcome: { crashPoint: crashState.crashPoint },
              status: 'lost'
            });
          }
        }
      }
    } else if (crashState.phase === 'crashed') {
      crashState.countdown -= 0.1;
      if (crashState.countdown <= 0) {
        crashState = {
          roundCode: await generateSeriesPeriod('crash'),
          phase: 'betting',
          countdown: 8,
          multiplier: 1.0,
          crashPoint: 2.0,
          source: 'auto',
          bets: new Map()
        };
      }
    }

    io.emit('crash:state', {
      roundCode: crashState.roundCode,
      phase: crashState.phase,
      countdown: Math.max(0, Number(crashState.countdown.toFixed(1))),
      multiplier: crashState.multiplier,
      crashPoint: crashState.phase === 'crashed' ? crashState.crashPoint : null,
      activePlayers: Array.from(crashState.bets.values())
    });
  }, 100);
}

app.get('/api/games/crash/state', requireAuth, async (req, res) => {
  const recent = (await db.all('SELECT round_code, result_json, created_at FROM game_rounds WHERE game_key = ? ORDER BY id DESC LIMIT 20', ['crash'])).map((r) => ({ ...r, result: JSON.parse(r.result_json) }));
  const bet1 = crashState.bets.get(`${req.user.id}:1`) || null;
  const bet2 = crashState.bets.get(`${req.user.id}:2`) || null;

  res.json({
    roundCode: crashState.roundCode,
    phase: crashState.phase,
    countdown: Math.max(0, Number(crashState.countdown.toFixed(1))),
    multiplier: crashState.multiplier,
    myBet: bet1,
    myBets: { 1: bet1, 2: bet2 },
    recent
  });
});

app.post('/api/games/crash/bet', requireAuth, async (req, res) => {
  if (crashState.phase !== 'betting') {
    return res.status(400).json({ error: 'Betting is only open before takeoff' });
  }
  const slot = Number(req.body.slot) === 2 ? 2 : 1;
  const betKey = `${req.user.id}:${slot}`;
  if (crashState.bets.has(betKey)) {
    return res.status(400).json({ error: `Bet ${slot} is already placed for this round` });
  }
  const check = await validateAndDeductBet(req.user, 'crash', req.body.amount);
  if (check.error) return res.status(check.status).json({ error: check.error, code: check.code });

  const autoCashoutRaw = Number(req.body.autoCashout);
  const autoCashout = Number.isFinite(autoCashoutRaw) && autoCashoutRaw >= 1.01 ? Number(autoCashoutRaw.toFixed(2)) : null;

  const bet = {
    slot,
    userId: req.user.id,
    username: req.user.username,
    amount: check.amount,
    autoCashout,
    winRateOverride: req.user.win_rate_override,
    cashedOut: false,
    cashoutMultiplier: null,
    payout: 0
  };
  crashState.bets.set(betKey, bet);
  res.json({ ok: true, slot, bet });
});

app.post('/api/games/crash/cancel', requireAuth, async (req, res) => {
  if (crashState.phase !== 'betting') {
    return res.status(400).json({ error: 'Cannot cancel after takeoff' });
  }
  const slot = Number(req.body.slot) === 2 ? 2 : 1;
  const betKey = `${req.user.id}:${slot}`;
  const bet = crashState.bets.get(betKey);
  if (!bet) {
    return res.status(400).json({ error: 'No active bet to cancel' });
  }
  crashState.bets.delete(betKey);
  await db.run('UPDATE users SET coins = coins + ?, total_wagered = CASE WHEN total_wagered >= ? THEN total_wagered - ? ELSE 0 END WHERE id = ?', [bet.amount, bet.amount, bet.amount, req.user.id]);
  await emitWalletUpdate(req.user.id);
  res.json({ ok: true, slot });
});

app.post('/api/games/crash/cashout', requireAuth, async (req, res) => {
  if (crashState.phase !== 'flying') {
    return res.status(400).json({ error: 'Cannot cash out right now' });
  }
  const slot = Number(req.body.slot) === 2 ? 2 : 1;
  const betKey = `${req.user.id}:${slot}`;
  const bet = crashState.bets.get(betKey);
  if (!bet || bet.cashedOut) {
    return res.status(400).json({ error: 'No active bet to cash out' });
  }
  bet.cashedOut = true;
  bet.cashoutMultiplier = crashState.multiplier;
  bet.payout = Number((bet.amount * crashState.multiplier).toFixed(2));

  await recordBet({
    userId: req.user.id,
    gameKey: 'crash',
    roundCode: crashState.roundCode,
    betAmount: bet.amount,
    payout: bet.payout,
    choice: { slot, cashoutAt: bet.cashoutMultiplier },
    outcome: { cashedOut: true, multiplier: bet.cashoutMultiplier },
    status: 'won'
  });

  res.json({ ok: true, slot, bet });
});

// ============================================================================
// Instant Game 3: Mines
// ============================================================================
const activeMinesSessions = new Map(); // userId -> { amount, minesCount, revealed: [], multiplier, cfgSnapshot }

app.get('/api/games/mines/state', requireAuth, async (req, res) => {
  const session = activeMinesSessions.get(req.user.id);
  res.json({ session: session || null });
});

app.post('/api/games/mines/start', requireAuth, async (req, res) => {
  if (activeMinesSessions.has(req.user.id)) {
    return res.status(400).json({ error: 'You already have an active Mines game' });
  }
  const minesCount = Number(req.body.minesCount || 3);
  if (minesCount < 1 || minesCount > 24) {
    return res.status(400).json({ error: 'Mines count must be between 1 and 24' });
  }
  const check = await validateAndDeductBet(req.user, 'mines', req.body.amount);
  if (check.error) return res.status(check.status).json({ error: check.error, code: check.code });

  const session = {
    amount: check.amount,
    minesCount,
    revealed: [],
    multiplier: 1.0,
    houseEdge: check.cfg.house_edge
  };
  activeMinesSessions.set(req.user.id, session);
  res.json({ session });
});

app.post('/api/games/mines/reveal', requireAuth, async (req, res) => {
  const session = activeMinesSessions.get(req.user.id);
  if (!session) {
    return res.status(400).json({ error: 'No active Mines game' });
  }
  const tileIndex = Number(req.body.tileIndex);
  if (tileIndex < 0 || tileIndex > 24 || session.revealed.includes(tileIndex)) {
    return res.status(400).json({ error: 'Invalid tile' });
  }

  const cfg = await getGameConfig('mines');
  const { isMine, source } = await shouldMineHit(cfg, req.user, session.minesCount, session.revealed.length);

  if (isMine) {
    activeMinesSessions.delete(req.user.id);
    await recordBet({
      userId: req.user.id,
      gameKey: 'mines',
      roundCode: await generateSeriesPeriod('mines'),
      betAmount: session.amount,
      payout: 0,
      choice: { minesCount: session.minesCount, revealed: session.revealed, hitTile: tileIndex },
      outcome: { exploded: true, source },
      status: 'lost'
    });
    return res.json({ status: 'exploded', tileIndex, session: null });
  }

  session.revealed.push(tileIndex);
  session.multiplier = calcMinesMultiplier(session.minesCount, session.revealed.length, session.houseEdge);

  // Auto-cashout if all safe tiles revealed
  if (session.revealed.length >= 25 - session.minesCount) {
    const payout = Number((session.amount * session.multiplier).toFixed(2));
    activeMinesSessions.delete(req.user.id);
    await recordBet({
      userId: req.user.id,
      gameKey: 'mines',
      roundCode: await generateSeriesPeriod('mines'),
      betAmount: session.amount,
      payout,
      choice: { minesCount: session.minesCount, revealed: session.revealed },
      outcome: { cleared: true, multiplier: session.multiplier },
      status: 'won'
    });
    return res.json({ status: 'won', tileIndex, payout, multiplier: session.multiplier, session: null });
  }

  res.json({ status: 'safe', tileIndex, session });
});

app.post('/api/games/mines/cashout', requireAuth, async (req, res) => {
  const session = activeMinesSessions.get(req.user.id);
  if (!session || session.revealed.length === 0) {
    return res.status(400).json({ error: 'Reveal at least 1 safe gem before cashing out' });
  }
  const payout = Number((session.amount * session.multiplier).toFixed(2));
  activeMinesSessions.delete(req.user.id);

  await recordBet({
    userId: req.user.id,
    gameKey: 'mines',
    roundCode: await generateSeriesPeriod('mines'),
    betAmount: session.amount,
    payout,
    choice: { minesCount: session.minesCount, revealed: session.revealed },
    outcome: { cashedOut: true, multiplier: session.multiplier },
    status: 'won'
  });

  res.json({ status: 'cashed_out', payout, multiplier: session.multiplier });
});

// ============================================================================
// Instant Game 4: Dice Roll
// ============================================================================
app.post('/api/games/dice/play', requireAuth, async (req, res) => {
  const target = Number(req.body.target);
  const direction = req.body.direction === 'under' ? 'under' : 'over';
  if (Number.isNaN(target) || target < 2 || target > 98) {
    return res.status(400).json({ error: 'Target must be between 2 and 98' });
  }
  const check = await validateAndDeductBet(req.user, 'dice', req.body.amount);
  if (check.error) return res.status(check.status).json({ error: check.error, code: check.code });

  const { roll, won, multiplier, source } = await resolveDiceRoll(check.cfg, req.user, target, direction);
  const payout = won ? Number((check.amount * multiplier).toFixed(2)) : 0;

  await recordBet({
    userId: req.user.id,
    gameKey: 'dice',
    roundCode: await generateSeriesPeriod('dice'),
    betAmount: check.amount,
    payout,
    choice: { target, direction },
    outcome: { roll, won, multiplier, source },
    status: won ? 'won' : 'lost'
  });

  res.json({ roll, won, multiplier, payout });
});

// ============================================================================
// Instant Game 5: Spin Wheel
// ============================================================================
app.post('/api/games/wheel/spin', requireAuth, async (req, res) => {
  const check = await validateAndDeductBet(req.user, 'wheel', req.body.amount);
  if (check.error) return res.status(check.status).json({ error: check.error, code: check.code });

  const { segmentIndex, segment, source } = await resolveSpinWheel(check.cfg, req.user);
  const payout = Number((check.amount * segment.multiplier).toFixed(2));
  const status = payout > 0 ? 'won' : 'lost';

  await recordBet({
    userId: req.user.id,
    gameKey: 'wheel',
    roundCode: await generateSeriesPeriod('wheel'),
    betAmount: check.amount,
    payout,
    choice: { action: 'spin' },
    outcome: { segmentIndex, segment, source },
    status
  });

  res.json({ segmentIndex, segment, payout });
});

// ============================================================================
// Instant Game 6: Number Roulette
// ============================================================================
app.post('/api/games/roulette/spin', requireAuth, async (req, res) => {
  const bets = req.body.bets;
  if (!Array.isArray(bets) || bets.length === 0) {
    return res.status(400).json({ error: 'Place at least one bet on the roulette board' });
  }

  const totalAmount = bets.reduce((sum, b) => sum + Number(b.amount || 0), 0);
  const check = await validateAndDeductBet(req.user, 'roulette', totalAmount);
  if (check.error) return res.status(check.status).json({ error: check.error, code: check.code });

  const { number, source } = await resolveRouletteNumber(check.cfg, bets, req.user);
  const color = number === 0 ? 'green' : ROULETTE_REDS.has(number) ? 'red' : 'black';

  let totalPayout = 0;
  for (const b of bets) {
    totalPayout += calcRoulettePayout(b.betType, b.betValue, Number(b.amount), number);
  }
  totalPayout = Number(totalPayout.toFixed(2));

  const roundCode = await generateSeriesPeriod('roulette');
  (await db.run('INSERT INTO game_rounds (game_key, round_code, result_json, source) VALUES (?, ?, ?, ?)', ['roulette', roundCode, JSON.stringify({ number, color }), source]));

  await recordBet({
    userId: req.user.id,
    gameKey: 'roulette',
    roundCode,
    betAmount: totalAmount,
    payout: totalPayout,
    choice: bets,
    outcome: { number, color, source },
    status: totalPayout > 0 ? 'won' : 'lost'
  });

  res.json({ roundCode, number, color, totalPayout });
});

// ============================================================================
// K3 Lotre, 5D Lotre, TRX Win Go & MotoRace Endpoints
// ============================================================================
app.post('/api/games/k3/play', requireAuth, async (req, res) => {
  const bets = req.body.bets;
  if (!Array.isArray(bets) || bets.length === 0) {
    return res.status(400).json({ error: 'Select at least one K3 bet' });
  }
  const totalAmount = bets.reduce((s, b) => s + Number(b.amount || 0), 0);
  const check = await validateAndDeductBet(req.user, 'k3', totalAmount);
  if (check.error) return res.status(check.status).json({ error: check.error, code: check.code });

  const { dice, sum, source } = await resolveK3(check.cfg, bets, req.user);
  let totalPayout = 0;
  for (const b of bets) totalPayout += calcK3Payout(b, dice);
  totalPayout = Number(totalPayout.toFixed(2));

  const roundCode = await generateSeriesPeriod('k3');
  (await db.run('INSERT INTO game_rounds (game_key, round_code, result_json, source) VALUES (?, ?, ?, ?)', ['k3', roundCode, JSON.stringify({ dice, sum }), source]));
  await recordBet({
    userId: req.user.id, gameKey: 'k3', roundCode, betAmount: totalAmount, payout: totalPayout,
    choice: bets, outcome: { dice, sum, source }, status: totalPayout > 0 ? 'won' : 'lost'
  });
  res.json({ roundCode, dice, sum, totalPayout });
});

app.post('/api/games/5d/play', requireAuth, async (req, res) => {
  const bets = req.body.bets;
  if (!Array.isArray(bets) || bets.length === 0) {
    return res.status(400).json({ error: 'Select at least one 5D bet' });
  }
  const totalAmount = bets.reduce((s, b) => s + Number(b.amount || 0), 0);
  const check = await validateAndDeductBet(req.user, '5d', totalAmount);
  if (check.error) return res.status(check.status).json({ error: check.error, code: check.code });

  const { digits, sum, source } = await resolve5D(check.cfg, bets, req.user);
  let totalPayout = 0;
  for (const b of bets) totalPayout += calc5DPayout(b, digits);
  totalPayout = Number(totalPayout.toFixed(2));

  const roundCode = await generateSeriesPeriod('5d');
  (await db.run('INSERT INTO game_rounds (game_key, round_code, result_json, source) VALUES (?, ?, ?, ?)', ['5d', roundCode, JSON.stringify({ digits, sum }), source]));
  await recordBet({
    userId: req.user.id, gameKey: '5d', roundCode, betAmount: totalAmount, payout: totalPayout,
    choice: bets, outcome: { digits, sum, source }, status: totalPayout > 0 ? 'won' : 'lost'
  });
  res.json({ roundCode, digits, sum, totalPayout });
});

app.post('/api/games/trx/play', requireAuth, async (req, res) => {
  const { betType, value, amount } = req.body;
  const check = await validateAndDeductBet(req.user, 'trx_wingo', amount);
  if (check.error) return res.status(check.status).json({ error: check.error, code: check.code });

  const resWin = await resolveColorPredictionResult([{ choice: { betType, value }, amount: check.amount, winRateOverride: req.user.win_rate_override }]);
  const payout = calcColorPredictionPayout({ betType, value }, check.amount, resWin.number, resWin.colors);
  const hash = Math.random().toString(16).slice(2, 10) + resWin.number;
  const blockHeight = 67800000 + Math.floor(Math.random() * 99999);
  const roundCode = await generateSeriesPeriod('trx_wingo');

  (await db.run('INSERT INTO game_rounds (game_key, round_code, result_json, source) VALUES (?, ?, ?, ?)', ['trx_wingo', roundCode, JSON.stringify({ ...resWin, blockHeight, hash }), resWin.source]));
  await recordBet({
    userId: req.user.id, gameKey: 'trx_wingo', roundCode, betAmount: check.amount, payout,
    choice: { betType, value }, outcome: { ...resWin, blockHeight, hash }, status: payout > 0 ? 'won' : 'lost'
  });
  res.json({ roundCode, ...resWin, blockHeight, hash, payout });
});

app.post('/api/games/motorace/play', requireAuth, async (req, res) => {
  const bets = req.body.bets;
  if (!Array.isArray(bets) || bets.length === 0) {
    return res.status(400).json({ error: 'Select at least one MotoRace bet' });
  }
  const totalAmount = bets.reduce((s, b) => s + Number(b.amount || 0), 0);
  const check = await validateAndDeductBet(req.user, 'motorace', totalAmount);
  if (check.error) return res.status(check.status).json({ error: check.error, code: check.code });

  const { ranking, source } = resolveMotoRace(check.cfg, bets, req.user);
  let totalPayout = 0;
  for (const b of bets) totalPayout += calcMotoRacePayout(b, ranking);
  totalPayout = Number(totalPayout.toFixed(2));

  const roundCode = await generateSeriesPeriod('motorace');
  (await db.run('INSERT INTO game_rounds (game_key, round_code, result_json, source) VALUES (?, ?, ?, ?)', ['motorace', roundCode, JSON.stringify({ ranking }), source]));
  await recordBet({
    userId: req.user.id, gameKey: 'motorace', roundCode, betAmount: totalAmount, payout: totalPayout,
    choice: bets, outcome: { ranking, source }, status: totalPayout > 0 ? 'won' : 'lost'
  });
  res.json({ roundCode, ranking, totalPayout });
});

// ============================================================================
// Admin Panel Routes
// ============================================================================
app.get('/api/admin/dashboard', requireAuth, requireAdmin, async (req, res) => {
  const totalUsersRow = await db.get("SELECT COUNT(*) as c FROM users WHERE role = 'user'");
  const totalCoinsRow = await db.get("SELECT COALESCE(SUM(coins), 0) as s FROM users WHERE role = 'user'");
  const pendingDepositsRow = await db.get("SELECT COUNT(*) as c, COALESCE(SUM(amount), 0) as s FROM transactions WHERE type = 'deposit' AND status = 'pending'");
  const pendingWithdrawsRow = await db.get("SELECT COUNT(*) as c, COALESCE(SUM(amount), 0) as s FROM transactions WHERE type = 'withdraw' AND status = 'pending'");
  const betStats = await db.get('SELECT COUNT(*) as total_bets, COALESCE(SUM(bet_amount), 0) as total_wagered, COALESCE(SUM(payout), 0) as total_payout FROM bets');

  const totalUsers = Number(totalUsersRow?.c || 0);
  const totalCoins = Number(totalCoinsRow?.s || 0);
  const pendingDeposits = {
    c: Number(pendingDepositsRow?.c || 0),
    s: Number(pendingDepositsRow?.s || 0)
  };
  const pendingWithdraws = {
    c: Number(pendingWithdrawsRow?.c || 0),
    s: Number(pendingWithdrawsRow?.s || 0)
  };
  const totalBets = Number(betStats?.total_bets ?? betStats?.totalBets ?? 0);
  const totalWagered = Number(betStats?.total_wagered ?? betStats?.totalWagered ?? 0);
  const totalPayout = Number(betStats?.total_payout ?? betStats?.totalPayout ?? 0);

  res.json({
    totalUsers,
    totalCoins,
    pendingDeposits,
    pendingWithdraws,
    totalBets,
    totalWagered,
    houseProfit: Number((totalWagered - totalPayout).toFixed(2))
  });
});

app.get('/api/admin/notifications', requireAuth, requireAdmin, async (req, res) => {
  const notifications = (await db.all("SELECT * FROM notifications WHERE target_role = 'admin' ORDER BY id DESC LIMIT 50"));
  const sentNotifications = (await db.all("SELECT * FROM notifications WHERE target_role = 'user' ORDER BY id DESC LIMIT 50"));
  res.json({ notifications, sentNotifications });
});

app.post('/api/admin/notifications/send', requireAuth, requireAdmin, async (req, res) => {
  const { targetUserId, title, message, type = 'system' } = req.body;
  if (!title || !message) {
    return res.status(400).json({ error: 'Title and message are required' });
  }
  const uid = !targetUserId || targetUserId === 'all' ? null : Number(targetUserId);
  const info = (await db.run('INSERT INTO notifications (target_role, target_user_id, type, title, message, meta_json) VALUES (?, ?, ?, ?, ?, ?)', ['user', uid, type, String(title).trim(), String(message).trim(), JSON.stringify({ sentByAdmin: true })]));

  const notif = (await db.get('SELECT * FROM notifications WHERE id = ?', [info.lastInsertRowid]));
  if (uid === null) {
    io.emit('user:notification', notif);
  } else {
    io.to(`user:${uid}`).emit('user:notification', notif);
  }
  res.status(201).json({ notification: notif });
});

app.post('/api/admin/notifications/read', requireAuth, requireAdmin, async (req, res) => {
  (await db.run("UPDATE notifications SET is_read = 1 WHERE target_role = 'admin'"));
  res.json({ ok: true });
});

app.get('/api/admin/transactions', requireAuth, requireAdmin, async (req, res) => {
  const { status, type } = req.query;
  let sql = `
    SELECT t.*, u.username, u.email, u.coins as user_coins
    FROM transactions t
    JOIN users u ON u.id = t.user_id
    WHERE 1=1
  `;
  const params = [];
  if (status && status !== 'all') {
    sql += ' AND t.status = ?';
    params.push(status);
  }
  if (type && type !== 'all') {
    sql += ' AND t.type = ?';
    params.push(type);
  }
  sql += ' ORDER BY t.id DESC LIMIT 100';
  const transactions = (await db.all(sql, [...params]));
  res.json({ transactions });
});

app.post('/api/admin/transactions/:id/approve', requireAuth, requireAdmin, async (req, res) => {
  const tx = (await db.get('SELECT * FROM transactions WHERE id = ?', [req.params.id]));
  if (!tx) return res.status(404).json({ error: 'Transaction not found' });
  if (tx.status !== 'pending') return res.status(400).json({ error: 'Transaction already processed' });

  const adminNote = String(req.body.adminNote || 'Approved by Admin').trim();

  if (tx.type === 'deposit') {
    (await db.run('UPDATE users SET coins = coins + ?, total_deposited = total_deposited + ? WHERE id = ?', [tx.amount, tx.amount, tx.user_id]));
    await emitWalletUpdate(tx.user_id);
    await createNotification({
      targetRole: 'user',
      targetUserId: tx.user_id,
      type: 'deposit_approved',
      title: 'Coins Credited!',
      message: `Your deposit of ${tx.amount} coins has been approved and added to your wallet.`
    });
  } else if (tx.type === 'withdraw') {
    await createNotification({
      targetRole: 'user',
      targetUserId: tx.user_id,
      type: 'withdraw_approved',
      title: 'Withdrawal Approved',
      message: `Your withdrawal of ${tx.amount} coins has been processed.`
    });
  }

  (await db.run("UPDATE transactions SET status = 'approved', admin_note = ?, processed_at = CURRENT_TIMESTAMP WHERE id = ?", [adminNote, tx.id]));

  res.json({ ok: true });
});

app.post('/api/admin/transactions/:id/reject', requireAuth, requireAdmin, async (req, res) => {
  const tx = (await db.get('SELECT * FROM transactions WHERE id = ?', [req.params.id]));
  if (!tx) return res.status(404).json({ error: 'Transaction not found' });
  if (tx.status !== 'pending') return res.status(400).json({ error: 'Transaction already processed' });

  const adminNote = String(req.body.adminNote || 'Rejected by Admin').trim();

  if (tx.type === 'withdraw') {
    // Refund locked coins back to user
    (await db.run('UPDATE users SET coins = coins + ? WHERE id = ?', [tx.amount, tx.user_id]));
    await emitWalletUpdate(tx.user_id);
  }

  await createNotification({
    targetRole: 'user',
    targetUserId: tx.user_id,
    type: tx.type === 'deposit' ? 'deposit_rejected' : 'withdraw_rejected',
    title: `${tx.type === 'deposit' ? 'Deposit' : 'Withdrawal'} Rejected`,
    message: `Your ${tx.type} of ${tx.amount} coins was rejected. Reason: ${adminNote}`
  });

  (await db.run("UPDATE transactions SET status = 'rejected', admin_note = ?, processed_at = CURRENT_TIMESTAMP WHERE id = ?", [adminNote, tx.id]));

  res.json({ ok: true });
});

// Payment Links CRUD
app.get('/api/admin/payment-links', requireAuth, requireAdmin, async (req, res) => {
  const links = (await db.all('SELECT * FROM payment_links ORDER BY id DESC'));
  res.json({ links });
});

app.post('/api/admin/payment-links', requireAuth, requireAdmin, async (req, res) => {
  const { title, type, account_or_url, qr_url, instructions, min_amount, max_amount, is_active } = req.body;
  if (!title || !account_or_url) {
    return res.status(400).json({ error: 'Title and Payment Link/ID are required' });
  }
  const info = (await db.run(`
    INSERT INTO payment_links (title, type, account_or_url, qr_url, instructions, min_amount, max_amount, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `, [title,
    type || 'link',
    account_or_url,
    qr_url || '',
    instructions || '',
    Number(min_amount || 100),
    Number(max_amount || 100000),
    is_active === false ? 0 : 1]));
  const link = (await db.get('SELECT * FROM payment_links WHERE id = ?', [info.lastInsertRowid]));
  res.status(201).json({ link });
});

app.put('/api/admin/payment-links/:id', requireAuth, requireAdmin, async (req, res) => {
  const { title, type, account_or_url, qr_url, instructions, min_amount, max_amount, is_active } = req.body;
  (await db.run(`
    UPDATE payment_links
    SET title = ?, type = ?, account_or_url = ?, qr_url = ?, instructions = ?,
        min_amount = ?, max_amount = ?, is_active = ?
    WHERE id = ?
  `, [title,
    type,
    account_or_url,
    qr_url || '',
    instructions || '',
    Number(min_amount || 100),
    Number(max_amount || 100000),
    is_active ? 1 : 0,
    req.params.id]));
  const link = (await db.get('SELECT * FROM payment_links WHERE id = ?', [req.params.id]));
  res.json({ link });
});

app.delete('/api/admin/payment-links/:id', requireAuth, requireAdmin, async (req, res) => {
  (await db.run('DELETE FROM payment_links WHERE id = ?', [req.params.id]));
  res.json({ ok: true });
});

// Admin Platform Settings (Joining Bonus, New User Win Rate, Min First Deposit for Withdraw)
app.get('/api/admin/settings', requireAuth, requireAdmin, async (req, res) => {
  res.json({ settings: await getPlatformSettings() });
});

app.put('/api/admin/settings', requireAuth, requireAdmin, async (req, res) => {
  const { joining_bonus_coins, new_user_win_rate, min_first_deposit_for_withdraw } = req.body;
  if (joining_bonus_coins !== undefined) {
    await setPlatformSetting('joining_bonus_coins', Math.max(0, Number(joining_bonus_coins)));
  }
  if (new_user_win_rate !== undefined) {
    await setPlatformSetting('new_user_win_rate', Math.min(100, Math.max(0, Number(new_user_win_rate))));
  }
  if (min_first_deposit_for_withdraw !== undefined) {
    await setPlatformSetting('min_first_deposit_for_withdraw', Math.max(0, Number(min_first_deposit_for_withdraw)));
  }
  res.json({ settings: await getPlatformSettings() });
});

// User Configurations CRUD
app.get('/api/admin/users', requireAuth, requireAdmin, async (req, res) => {
  const users = (await db.all('SELECT id, username, email, role, coins, status, win_rate_override, max_bet, joining_bonus_received, total_wagered, total_deposited, created_at FROM users ORDER BY id DESC'));
  res.json({ users });
});

app.put('/api/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
  const target = (await db.get('SELECT * FROM users WHERE id = ?', [req.params.id]));
  if (!target) return res.status(404).json({ error: 'User not found' });

  const { status, max_bet, win_rate_override, coinAdjustment, role, newPassword } = req.body;

  if (status) {
    (await db.run('UPDATE users SET status = ? WHERE id = ?', [status, target.id]));
  }
  if (max_bet !== undefined) {
    (await db.run('UPDATE users SET max_bet = ? WHERE id = ?', [Number(max_bet), target.id]));
  }
  if (win_rate_override !== undefined) {
    const val = win_rate_override === '' || win_rate_override === null ? null : Number(win_rate_override);
    (await db.run('UPDATE users SET win_rate_override = ? WHERE id = ?', [val, target.id]));
  }
  if (role && ['user', 'admin'].includes(role)) {
    (await db.run('UPDATE users SET role = ? WHERE id = ?', [role, target.id]));
  }
  if (newPassword && String(newPassword).length >= 6) {
    const hash = bcrypt.hashSync(String(newPassword), 10);
    (await db.run('UPDATE users SET password_hash = ? WHERE id = ?', [hash, target.id]));
  }
  if (coinAdjustment && Number(coinAdjustment) !== 0) {
    const delta = Number(coinAdjustment);
    (await db.run('UPDATE users SET coins = MAX(0, coins + ?) WHERE id = ?', [delta, target.id]));
    (await db.run(`
      INSERT INTO transactions (user_id, type, amount, payment_method_name, reference_id, admin_note, status)
      VALUES (?, ?, ?, 'Admin Adjustment', 'ADMIN-ADJ', 'Manual balance adjustment by Admin', 'approved')
    `, [target.id, delta > 0 ? 'admin_credit' : 'admin_debit', Math.abs(delta)]));
    await emitWalletUpdate(target.id);
  }

  const updated = (await db.get('SELECT id, username, email, role, coins, status, win_rate_override, max_bet, created_at FROM users WHERE id = ?', [target.id]));
  res.json({ user: updated });
});

// Game Result & Algorithm Control
app.get('/api/admin/games', requireAuth, requireAdmin, async (req, res) => {
  const rows = (await db.all('SELECT * FROM game_configs'));
  const games = rows.map((r) => ({
    ...r,
    is_enabled: Boolean(r.is_enabled),
    manual_next_result: r.manual_next_result ? JSON.parse(r.manual_next_result) : null,
    custom_params: r.custom_params ? JSON.parse(r.custom_params) : {}
  }));
  res.json({ games });
});

app.put('/api/admin/games/:gameKey', requireAuth, requireAdmin, async (req, res) => {
  const existing = (await db.get('SELECT * FROM game_configs WHERE game_key = ?', [req.params.gameKey]));
  if (!existing) return res.status(404).json({ error: 'Game not found' });

  const {
    is_enabled,
    mode,
    algorithm,
    house_edge,
    win_rate,
    min_bet,
    max_bet,
    manual_next_result,
    custom_params
  } = req.body;

  (await db.run(`
    UPDATE game_configs
    SET is_enabled = ?,
        mode = ?,
        algorithm = ?,
        house_edge = ?,
        win_rate = ?,
        min_bet = ?,
        max_bet = ?,
        manual_next_result = ?,
        custom_params = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE game_key = ?
  `, [is_enabled !== undefined ? (is_enabled ? 1 : 0) : existing.is_enabled,
    mode || existing.mode,
    algorithm || existing.algorithm,
    house_edge !== undefined ? Number(house_edge) : existing.house_edge,
    win_rate !== undefined ? Number(win_rate) : existing.win_rate,
    min_bet !== undefined ? Number(min_bet) : existing.min_bet,
    max_bet !== undefined ? Number(max_bet) : existing.max_bet,
    manual_next_result !== undefined
      ? (manual_next_result ? JSON.stringify(manual_next_result) : null)
      : existing.manual_next_result,
    custom_params !== undefined ? JSON.stringify(custom_params) : existing.custom_params,
    req.params.gameKey]));

  io.emit('games:config_updated', { gameKey: req.params.gameKey });
  res.json({ game: await getGameConfig(req.params.gameKey) });
});

app.get('/api/admin/wingo/live', requireAuth, requireAdmin, async (req, res) => {
  const cfg = await getGameConfig('color_prediction');
  const custom = cfg?.custom_params || {};
  const variants = await Promise.all(
    Object.entries(colorStates).map(async ([v, st]) => {
      const recent = (await db.all('SELECT round_code, result_json, created_at FROM game_rounds WHERE game_key = ? ORDER BY id DESC LIMIT 5', [`color_prediction_${v}`])).map((r) => ({ ...r, result: JSON.parse(r.result_json) }));
      return {
        variant: v,
        duration: st.duration,
        roundCode: st.roundCode,
        secondsLeft: st.secondsLeft,
        betsCount: st.bets.length,
        totalStake: st.bets.reduce((s, b) => s + Number(b.amount || 0), 0),
        recent
      };
    })
  );
  res.json({
    variants,
    variantOverrides: custom.variantOverrides || {},
    periodOverrides: custom.periodOverrides || {}
  });
});

app.post('/api/admin/wingo/override', requireAuth, requireAdmin, async (req, res) => {
  const { variant, periodNumber, number } = req.body;
  const num = Number(number);
  if (Number.isNaN(num) || num < 0 || num > 9) {
    return res.status(400).json({ error: 'Number must be between 0 and 9' });
  }
  const cfg = await getGameConfig('color_prediction');
  const custom = cfg?.custom_params ? { ...cfg.custom_params } : {};
  custom.variantOverrides = custom.variantOverrides || {};
  custom.periodOverrides = custom.periodOverrides || {};

  if (periodNumber && String(periodNumber).trim()) {
    custom.periodOverrides[String(periodNumber).trim()] = num;
  } else if (variant && WINGO_VARIANTS[variant]) {
    custom.variantOverrides[variant] = num;
  } else {
    return res.status(400).json({ error: 'Specify a valid variant (30s/1m/3m/5m) or periodNumber' });
  }

  (await db.run('UPDATE game_configs SET custom_params = ?, updated_at = CURRENT_TIMESTAMP WHERE game_key = ?', [JSON.stringify(custom), 'color_prediction']));
  io.emit('games:config_updated', { gameKey: 'color_prediction' });
  res.json({
    variantOverrides: custom.variantOverrides,
    periodOverrides: custom.periodOverrides
  });
});

app.delete('/api/admin/wingo/override', requireAuth, requireAdmin, async (req, res) => {
  const { variant, periodNumber } = req.body || {};
  const cfg = await getGameConfig('color_prediction');
  const custom = cfg?.custom_params ? { ...cfg.custom_params } : {};
  if (periodNumber && custom.periodOverrides) {
    delete custom.periodOverrides[String(periodNumber)];
  }
  if (variant && custom.variantOverrides) {
    delete custom.variantOverrides[variant];
  }
  (await db.run('UPDATE game_configs SET custom_params = ?, updated_at = CURRENT_TIMESTAMP WHERE game_key = ?', [JSON.stringify(custom), 'color_prediction']));
  io.emit('games:config_updated', { gameKey: 'color_prediction' });
  res.json({
    variantOverrides: custom.variantOverrides || {},
    periodOverrides: custom.periodOverrides || {}
  });
});

app.get('/api/admin/bets', requireAuth, requireAdmin, async (req, res) => {
  const { gameKey = 'all', userId = 'all', status = 'all', search = '', limit = 250 } = req.query;
  const where = [];
  const params = [];

  if (gameKey && gameKey !== 'all') {
    where.push('b.game_key = ?');
    params.push(gameKey);
  }
  if (userId && userId !== 'all') {
    where.push('b.user_id = ?');
    params.push(Number(userId));
  }
  if (status && status !== 'all') {
    where.push('b.status = ?');
    params.push(status);
  }
  if (search && String(search).trim()) {
    const q = `%${String(search).trim()}%`;
    where.push('(u.username LIKE ? OR u.phone LIKE ? OR b.round_code LIKE ?)');
    params.push(q, q, q);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const maxRows = Math.min(500, Math.max(10, Number(limit) || 250));

  const bets = (await db.all(`
    SELECT b.*, u.username, u.phone
    FROM bets b
    LEFT JOIN users u ON u.id = b.user_id
    ${whereSql}
    ORDER BY b.id DESC
    LIMIT ?
  `, [...params, maxRows])).map((r) => ({
    ...r,
    choice: r.choice_json ? JSON.parse(r.choice_json) : {},
    outcome: r.outcome_json ? JSON.parse(r.outcome_json) : {}
  }));

  const summaryRow = (await db.get(`
    SELECT
      COUNT(*) as total_bets,
      COALESCE(SUM(b.bet_amount), 0) as total_wagered,
      COALESCE(SUM(b.payout), 0) as total_payout
    FROM bets b
    LEFT JOIN users u ON u.id = b.user_id
    ${whereSql}
  `, [...params]));

  const totalBets = Number(summaryRow?.total_bets ?? summaryRow?.totalBets ?? 0);
  const totalWagered = Number(summaryRow?.total_wagered ?? summaryRow?.totalWagered ?? 0);
  const totalPayout = Number(summaryRow?.total_payout ?? summaryRow?.totalPayout ?? 0);

  res.json({
    bets,
    summary: {
      totalBets,
      totalWagered,
      totalPayout,
      houseNetProfit: Number((totalWagered - totalPayout).toFixed(2))
    }
  });
});

// ============================================================================
// Coupon & Promo Code Routes (User Redeem + Admin CRUD)
// ============================================================================
app.post('/api/promo/redeem', requireAuth, async (req, res) => {
  const rawCode = String(req.body.code || '').trim().toUpperCase();
  if (!rawCode) return res.status(400).json({ error: 'Please enter a gift / promo code' });

  const promo = (await db.get('SELECT * FROM promo_codes WHERE UPPER(code) = ? AND is_active = 1', [rawCode]));
  if (!promo) return res.status(404).json({ error: 'Invalid or expired gift code' });
  if (promo.used_count >= promo.max_uses) {
    return res.status(400).json({ error: 'This gift code has reached its maximum usage limit' });
  }

  const already = (await db.get('SELECT id FROM promo_redemptions WHERE promo_id = ? AND user_id = ?', [promo.id, req.user.id]));
  if (already) {
    return res.status(400).json({ error: 'You have already redeemed this gift code' });
  }

  (await db.run('INSERT INTO promo_redemptions (promo_id, user_id, code, amount) VALUES (?, ?, ?, ?)', [promo.id, req.user.id, promo.code, promo.bonus_coins]));
  (await db.run('UPDATE promo_codes SET used_count = used_count + 1 WHERE id = ?', [promo.id]));
  (await db.run('UPDATE users SET coins = coins + ? WHERE id = ?', [promo.bonus_coins, req.user.id]));
  (await db.run(`
    INSERT INTO transactions (user_id, type, amount, payment_method_name, reference_id, admin_note, status)
    VALUES (?, 'admin_credit', ?, 'Gift / Promo Code', ?, 'Promo code redeemed', 'approved')
  `, [req.user.id, promo.bonus_coins, promo.code]));

  await emitWalletUpdate(req.user.id);
  res.json({
    ok: true,
    code: promo.code,
    amount: promo.bonus_coins,
    message: `Gift code ${promo.code} redeemed! +₹${promo.bonus_coins} added to your wallet.`
  });
});

app.get('/api/promo/history', requireAuth, async (req, res) => {
  const redemptions = (await db.all('SELECT * FROM promo_redemptions WHERE user_id = ? ORDER BY id DESC LIMIT 20', [req.user.id]));
  res.json({ redemptions });
});

app.get('/api/admin/promos', requireAuth, requireAdmin, async (req, res) => {
  const promos = (await db.all('SELECT * FROM promo_codes ORDER BY id DESC'));
  res.json({ promos });
});

app.post('/api/admin/promos', requireAuth, requireAdmin, async (req, res) => {
  const code = String(req.body.code || '').trim().toUpperCase();
  const bonusCoins = Number(req.body.bonus_coins);
  const maxUses = Number(req.body.max_uses || 100);
  if (!code || !bonusCoins || bonusCoins <= 0) {
    return res.status(400).json({ error: 'Valid code and bonus amount are required' });
  }
  const exists = (await db.get('SELECT id FROM promo_codes WHERE UPPER(code) = ?', [code]));
  if (exists) return res.status(409).json({ error: 'Promo code already exists' });

  const info = (await db.run('INSERT INTO promo_codes (code, bonus_coins, max_uses, is_active) VALUES (?, ?, ?, 1)', [code, bonusCoins, maxUses]));
  const promo = (await db.get('SELECT * FROM promo_codes WHERE id = ?', [info.lastInsertRowid]));
  res.status(201).json({ promo });
});

app.put('/api/admin/promos/:id', requireAuth, requireAdmin, async (req, res) => {
  const { is_active } = req.body;
  (await db.run('UPDATE promo_codes SET is_active = ? WHERE id = ?', [is_active ? 1 : 0, req.params.id]));
  res.json({ ok: true });
});

app.delete('/api/admin/promos/:id', requireAuth, requireAdmin, async (req, res) => {
  (await db.run('DELETE FROM promo_redemptions WHERE promo_id = ?', [req.params.id]));
  (await db.run('DELETE FROM promo_codes WHERE id = ?', [req.params.id]));
  res.json({ ok: true });
});

// ============================================================================
// Referral System (User Custom Referral ID + Admin Referral Approval)
// ============================================================================
app.get('/api/referrals/me', requireAuth, async (req, res) => {
  const referrals = await db.all(`
    SELECT r.*, u.username as referred_username, u.phone as referred_phone,
           u.total_deposited as referred_total_deposited, u.total_wagered as referred_total_wagered
    FROM referrals r
    LEFT JOIN users u ON u.id = r.referred_user_id
    WHERE r.referrer_id = ?
    ORDER BY r.id DESC
  `, [req.user.id]);

  const approvedCount = referrals.filter((r) => r.status === 'approved').length;
  const pendingCount = referrals.filter((r) => r.status === 'pending').length;
  const totalCommissionEarned = referrals
    .filter((r) => r.status === 'approved')
    .reduce((sum, r) => sum + Number(r.bonus_coins || 0), 0);

  res.json({
    inviteCode: req.user.invite_code || '',
    totalReferrals: referrals.length,
    approvedCount,
    pendingCount,
    totalCommissionEarned,
    referrals
  });
});

app.put('/api/referrals/code', requireAuth, async (req, res) => {
  const raw = String(req.body.code || '').trim().toUpperCase();
  if (!/^[A-Z0-9_]{4,16}$/.test(raw)) {
    return res.status(400).json({ error: 'Referral ID must be 4–16 letters, numbers, or underscores (no spaces)' });
  }
  const existing = await db.get('SELECT id FROM users WHERE UPPER(invite_code) = ? AND id != ?', [raw, req.user.id]);
  if (existing) {
    return res.status(409).json({ error: 'This referral ID is already taken by another player' });
  }
  await db.run('UPDATE users SET invite_code = ? WHERE id = ?', [raw, req.user.id]);
  res.json({ inviteCode: raw, message: `Referral ID updated to ${raw}` });
});

app.get('/api/admin/referrals', requireAuth, requireAdmin, async (req, res) => {
  const { status = 'all' } = req.query;
  const where = status && status !== 'all' ? 'WHERE r.status = ?' : '';
  const params = status && status !== 'all' ? [status] : [];

  const referrals = await db.all(`
    SELECT r.*,
           ref_u.username as referrer_username, ref_u.phone as referrer_phone, ref_u.invite_code as referrer_code,
           new_u.username as referred_username, new_u.phone as referred_phone,
           new_u.total_deposited as referred_total_deposited, new_u.total_wagered as referred_total_wagered,
           new_u.coins as referred_coins
    FROM referrals r
    LEFT JOIN users ref_u ON ref_u.id = r.referrer_id
    LEFT JOIN users new_u ON new_u.id = r.referred_user_id
    ${where}
    ORDER BY r.id DESC
  `, params);

  const pendingRow = await db.get("SELECT COUNT(*) as c FROM referrals WHERE status = 'pending'");
  res.json({
    referrals,
    pendingCount: Number(pendingRow?.c || 0)
  });
});

app.post('/api/admin/referrals/:id/approve', requireAuth, requireAdmin, async (req, res) => {
  const ref = await db.get('SELECT * FROM referrals WHERE id = ?', [req.params.id]);
  if (!ref) return res.status(404).json({ error: 'Referral not found' });
  if (ref.status !== 'pending') return res.status(400).json({ error: 'Referral already processed' });

  const reward = req.body.bonusCoins !== undefined && Number(req.body.bonusCoins) >= 0
    ? Number(req.body.bonusCoins)
    : Number(ref.bonus_coins || 50);
  const note = req.body.adminNote || 'Approved by Admin';

  await db.run(
    "UPDATE referrals SET status = 'approved', bonus_coins = ?, admin_note = ?, processed_at = CURRENT_TIMESTAMP WHERE id = ?",
    [reward, note, ref.id]
  );

  if (reward > 0) {
    await db.run('UPDATE users SET coins = coins + ? WHERE id = ?', [reward, ref.referrer_id]);
    await emitWalletUpdate(ref.referrer_id);
  }

  const referredUser = await db.get('SELECT username FROM users WHERE id = ?', [ref.referred_user_id]);
  await createNotification({
    targetRole: 'user',
    targetUserId: ref.referrer_id,
    type: 'referral_approved',
    title: 'Referral Succeeded!',
    message: `Your referral (${referredUser?.username || 'New Player'}) was approved! +₹${reward} credited to your wallet.`,
    meta: { referralId: ref.id, bonusCoins: reward }
  });

  res.json({ ok: true, reward });
});

app.post('/api/admin/referrals/:id/reject', requireAuth, requireAdmin, async (req, res) => {
  const ref = await db.get('SELECT * FROM referrals WHERE id = ?', [req.params.id]);
  if (!ref) return res.status(404).json({ error: 'Referral not found' });
  if (ref.status !== 'pending') return res.status(400).json({ error: 'Referral already processed' });

  const note = req.body.adminNote || 'Rejected by Admin';
  await db.run(
    "UPDATE referrals SET status = 'rejected', admin_note = ?, processed_at = CURRENT_TIMESTAMP WHERE id = ?",
    [note, ref.id]
  );

  await createNotification({
    targetRole: 'user',
    targetUserId: ref.referrer_id,
    type: 'referral_rejected',
    title: 'Referral Rejected',
    message: `A pending referral (${ref.referral_code}) was not approved: ${note}`,
    meta: { referralId: ref.id }
  });

  res.json({ ok: true });
});

// Global Express error handler so async route errors never hang
app.use((err, _req, res, _next) => {
  console.error('Express error:', err?.message || err);
  if (!res.headersSent) {
    res.status(500).json({ error: err?.message || 'Internal server error' });
  }
});

// Start Live Game Loops
startColorPredictionLoop();
startCrashLoop();

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Royal Casino Server running on http://localhost:${PORT}`);
});
