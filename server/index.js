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

initDatabase();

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

function emitWalletUpdate(userId) {
  const row = db.prepare('SELECT coins FROM users WHERE id = ?').get(userId);
  if (row) {
    io.to(`user:${userId}`).emit('wallet:update', { coins: row.coins });
  }
}

function createNotification({ targetRole, targetUserId = null, type, title, message, meta = {} }) {
  const info = db.prepare(
    'INSERT INTO notifications (target_role, target_user_id, type, title, message, meta_json) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(targetRole, targetUserId, type, title, message, JSON.stringify(meta));

  const notif = db.prepare('SELECT * FROM notifications WHERE id = ?').get(info.lastInsertRowid);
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
app.post('/api/auth/register', (req, res) => {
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

  const existing = db.prepare(
    'SELECT id FROM users WHERE username = ? OR email = ? OR (phone IS NOT NULL AND phone = ?)'
  ).get(cleanUser, cleanEmail, cleanPhone || '');
  if (existing) {
    return res.status(409).json({ error: 'Account with this phone, username, or email already exists' });
  }

  const hash = bcrypt.hashSync(password, 10);
  const settings = getPlatformSettings();
  const bonus = settings.joining_bonus_coins;
  const winRate = settings.new_user_win_rate;
  const myInviteCode = String(Math.floor(100000000000 + Math.random() * 900000000000));

  const info = db.prepare(
    'INSERT INTO users (username, email, phone, invite_code, password_hash, role, coins, status, win_rate_override, joining_bonus_received) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(cleanUser, cleanEmail, cleanPhone, myInviteCode, hash, 'user', bonus, 'active', winRate, bonus);

  const user = db.prepare(
    'SELECT id, username, email, phone, invite_code, role, coins, status, win_rate_override, max_bet, joining_bonus_received, total_wagered, total_deposited, created_at FROM users WHERE id = ?'
  ).get(info.lastInsertRowid);

  const token = signToken(user);
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', (req, res) => {
  const { identifier, password } = req.body;
  if (!identifier || !password) {
    return res.status(400).json({ error: 'Phone/email and password are required' });
  }
  const clean = String(identifier).trim();
  const user = db.prepare(
    'SELECT * FROM users WHERE username = ? OR email = ? OR phone = ?'
  ).get(clean, clean.toLowerCase(), clean);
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

function getWithdrawalEligibility(user) {
  const settings = getPlatformSettings();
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

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user, eligibility: getWithdrawalEligibility(req.user) });
});

app.get('/api/wallet/eligibility', requireAuth, (req, res) => {
  res.json({ eligibility: getWithdrawalEligibility(req.user) });
});

// ============================================================================
// Public / User Routes: Payment Links, Wallet, Notifications, History
// ============================================================================
app.get('/api/payment-links', requireAuth, (req, res) => {
  const links = db.prepare('SELECT * FROM payment_links WHERE is_active = 1 ORDER BY id DESC').all();
  res.json({ links });
});

app.get('/api/games/configs', requireAuth, (req, res) => {
  const rows = db.prepare(
    'SELECT game_key, display_name, is_enabled, min_bet, max_bet, custom_params FROM game_configs'
  ).all();
  const configs = rows.map((r) => ({
    ...r,
    is_enabled: Boolean(r.is_enabled),
    custom_params: r.custom_params ? JSON.parse(r.custom_params) : {}
  }));
  res.json({ configs });
});

app.post('/api/wallet/deposit', requireAuth, (req, res) => {
  if (req.user.status === 'suspended') {
    return res.status(403).json({ error: 'Account suspended. Contact support.' });
  }
  const { amount, paymentMethodId, referenceId, userNote } = req.body;
  const amt = Number(amount);
  if (!amt || amt <= 0) {
    return res.status(400).json({ error: 'Enter a valid deposit amount' });
  }
  const method = db.prepare('SELECT * FROM payment_links WHERE id = ? AND is_active = 1').get(paymentMethodId);
  if (!method) {
    return res.status(404).json({ error: 'Selected payment method is not available' });
  }
  if (amt < method.min_amount || amt > method.max_amount) {
    return res.status(400).json({ error: `Amount must be between ${method.min_amount} and ${method.max_amount} coins` });
  }
  if (!referenceId || String(referenceId).trim().length < 4) {
    return res.status(400).json({ error: 'Please enter a valid UTR / Transaction Reference ID' });
  }

  const info = db.prepare(`
    INSERT INTO transactions (user_id, type, amount, payment_method_id, payment_method_name, reference_id, user_note, status)
    VALUES (?, 'deposit', ?, ?, ?, ?, ?, 'pending')
  `).run(req.user.id, amt, method.id, method.title, String(referenceId).trim(), String(userNote || '').trim());

  const tx = db.prepare('SELECT * FROM transactions WHERE id = ?').get(info.lastInsertRowid);

  createNotification({
    targetRole: 'admin',
    type: 'deposit_request',
    title: 'New Deposit Request',
    message: `${req.user.username} requested +${amt} coins via ${method.title} (Ref: ${tx.reference_id})`,
    meta: { transactionId: tx.id, userId: req.user.id, username: req.user.username, amount: amt }
  });

  res.status(201).json({ transaction: tx, message: 'Deposit request submitted. Admin will verify and credit your coins.' });
});

app.post('/api/wallet/withdraw', requireAuth, (req, res) => {
  if (req.user.status === 'suspended') {
    return res.status(403).json({ error: 'Account suspended. Contact support.' });
  }
  const elig = getWithdrawalEligibility(req.user);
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
  db.prepare('UPDATE users SET coins = coins - ? WHERE id = ?').run(amt, req.user.id);
  const info = db.prepare(`
    INSERT INTO transactions (user_id, type, amount, payment_method_name, reference_id, user_note, status)
    VALUES (?, 'withdraw', ?, 'User Payout', ?, ?, 'pending')
  `).run(req.user.id, amt, String(payoutDetails).trim(), String(userNote || '').trim());

  const tx = db.prepare('SELECT * FROM transactions WHERE id = ?').get(info.lastInsertRowid);
  emitWalletUpdate(req.user.id);

  createNotification({
    targetRole: 'admin',
    type: 'withdraw_request',
    title: 'New Withdrawal Request',
    message: `${req.user.username} requested withdrawal of ${amt} coins to ${tx.reference_id}`,
    meta: { transactionId: tx.id, userId: req.user.id, username: req.user.username, amount: amt }
  });

  res.status(201).json({ transaction: tx, message: 'Withdrawal request submitted for admin approval.' });
});

app.get('/api/wallet/transactions', requireAuth, (req, res) => {
  const transactions = db.prepare(
    'SELECT * FROM transactions WHERE user_id = ? ORDER BY id DESC LIMIT 50'
  ).all(req.user.id);
  res.json({ transactions });
});

app.get('/api/notifications', requireAuth, (req, res) => {
  const notifications = db.prepare(
    "SELECT * FROM notifications WHERE target_role = 'user' AND (target_user_id = ? OR target_user_id IS NULL) ORDER BY id DESC LIMIT 40"
  ).all(req.user.id);
  res.json({ notifications });
});

app.post('/api/notifications/read', requireAuth, (req, res) => {
  db.prepare("UPDATE notifications SET is_read = 1 WHERE target_role = 'user' AND (target_user_id = ? OR target_user_id IS NULL)").run(req.user.id);
  res.json({ ok: true });
});

app.get('/api/games/history', requireAuth, (req, res) => {
  const bets = db.prepare('SELECT * FROM bets WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(req.user.id);
  res.json({ bets });
});

app.get('/api/games/rounds/:gameKey', requireAuth, (req, res) => {
  const rounds = db.prepare(
    'SELECT id, game_key, round_code, result_json, created_at FROM game_rounds WHERE game_key = ? ORDER BY id DESC LIMIT 20'
  ).all(req.params.gameKey);
  res.json({
    rounds: rounds.map((r) => ({ ...r, result: JSON.parse(r.result_json) }))
  });
});

// ============================================================================
// Helper: Validate Bet
// ============================================================================
function validateAndDeductBet(user, gameKey, rawAmount) {
  if (user.status !== 'active') {
    return { error: 'Account is not active for betting', status: 403 };
  }
  const cfg = getGameConfig(gameKey);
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
  const freshUser = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  if (freshUser.coins < amount) {
    return { error: 'Insufficient coins', status: 400 };
  }
  db.prepare('UPDATE users SET coins = coins - ?, total_wagered = total_wagered + ? WHERE id = ?').run(amount, amount, user.id);
  emitWalletUpdate(user.id);
  return { cfg, amount, freshUser };
}

function recordBet({ userId, gameKey, roundCode = '', betAmount, payout, choice, outcome, status }) {
  if (payout > 0) {
    db.prepare('UPDATE users SET coins = coins + ? WHERE id = ?').run(payout, userId);
    emitWalletUpdate(userId);
  }
  const netProfit = Number((payout - betAmount).toFixed(2));
  db.prepare(`
    INSERT INTO bets (user_id, game_key, round_code, bet_amount, payout, net_profit, choice_json, outcome_json, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(userId, gameKey, roundCode, betAmount, payout, netProfit, JSON.stringify(choice), JSON.stringify(outcome), status);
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

function getTodayYMD() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return { now, ymd: `${yyyy}${mm}${dd}` };
}

function generateSeriesPeriod(seriesKey, durationSeconds = null) {
  const gameCode = GAME_SERIES_CODES[seriesKey] || '10000';
  const { now, ymd } = getTodayYMD();
  const prefix = `${ymd}${gameCode}`;

  if (durationSeconds) {
    const secsToday = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const slot = Math.floor(secsToday / durationSeconds) + 1;
    const prev = dailySerialCounters.get(prefix) || 0;
    const next = Math.max(slot, prev + 1);
    dailySerialCounters.set(prefix, next);
    return `${prefix}${String(next).padStart(4, '0')}`;
  }

  let current = dailySerialCounters.get(prefix);
  if (current === undefined) {
    const row = db
      .prepare('SELECT round_code FROM game_rounds WHERE round_code LIKE ? ORDER BY id DESC LIMIT 1')
      .get(`${prefix}%`);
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
  Object.entries(WINGO_VARIANTS).map(([v, dur]) => [
    v,
    {
      variant: v,
      duration: dur,
      roundCode: generateSeriesPeriod(`wingo_${v}`, dur),
      secondsLeft: dur,
      bets: []
    }
  ])
);

function startColorPredictionLoop() {
  setInterval(() => {
    for (const [v, st] of Object.entries(colorStates)) {
      st.secondsLeft -= 1;
      io.emit('color:tick', {
        variant: v,
        roundCode: st.roundCode,
        secondsLeft: st.secondsLeft,
        betsCount: st.bets.length
      });

      if (st.secondsLeft <= 0) {
        const result = resolveColorPredictionResult(
          st.bets.map((b) => ({
            choice: { betType: b.betType, value: b.value },
            amount: b.amount,
            winRateOverride: b.winRateOverride
          })),
          v,
          st.roundCode
        );

        db.prepare(
          'INSERT INTO game_rounds (game_key, round_code, result_json, source) VALUES (?, ?, ?, ?)'
        ).run(`color_prediction_${v}`, st.roundCode, JSON.stringify(result), result.source);

        for (const b of st.bets) {
          const payout = calcColorPredictionPayout(
            { betType: b.betType, value: b.value },
            b.amount,
            result.number,
            result.colors
          );
          const status = payout > 0 ? 'won' : 'lost';
          recordBet({
            userId: b.userId,
            gameKey: 'color_prediction',
            roundCode: st.roundCode,
            betAmount: b.amount,
            payout,
            choice: { variant: v, betType: b.betType, value: b.value },
            outcome: result,
            status
          });
          io.to(`user:${b.userId}`).emit('color:settled', {
            variant: v,
            roundCode: st.roundCode,
            payout,
            betAmount: b.amount,
            status,
            result
          });
        }

        io.emit('color:result', {
          variant: v,
          roundCode: st.roundCode,
          ...result
        });

        st.roundCode = generateSeriesPeriod(`wingo_${v}`, st.duration);
        st.secondsLeft = st.duration;
        st.bets = [];
      }
    }
  }, 1000);
}

app.get('/api/games/color/state', requireAuth, (req, res) => {
  const variant = WINGO_VARIANTS[req.query.variant] ? req.query.variant : '30s';
  const st = colorStates[variant];
  const myBets = st.bets.filter((b) => b.userId === req.user.id);
  const recent = db.prepare(
    'SELECT round_code, result_json, created_at FROM game_rounds WHERE game_key IN (?, ?) ORDER BY id DESC LIMIT 20'
  ).all(`color_prediction_${variant}`, variant === '30s' ? 'color_prediction' : `color_prediction_${variant}`)
    .map((r) => ({ ...r, result: JSON.parse(r.result_json) }));

  res.json({
    variant,
    roundCode: st.roundCode,
    secondsLeft: st.secondsLeft,
    myBets,
    recent
  });
});

app.post('/api/games/color/bet', requireAuth, (req, res) => {
  const variant = WINGO_VARIANTS[req.body.variant] ? req.body.variant : '30s';
  const st = colorStates[variant];
  if (st.secondsLeft <= 5) {
    return res.status(400).json({ error: 'Betting locked in last 5 seconds. Wait for next round.' });
  }
  const { betType, value, amount } = req.body;
  if (!['color', 'number', 'size'].includes(betType)) {
    return res.status(400).json({ error: 'Invalid bet type' });
  }
  const check = validateAndDeductBet(req.user, 'color_prediction', amount);
  if (check.error) return res.status(check.status).json({ error: check.error });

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
  roundCode: generateSeriesPeriod('crash'),
  phase: 'betting', // 'betting' | 'flying' | 'crashed'
  countdown: 8,
  multiplier: 1.0,
  crashPoint: 2.0,
  source: 'auto',
  bets: new Map() // userId -> { userId, username, amount, cashedOut, cashoutMultiplier, payout }
};

function startCrashLoop() {
  setInterval(() => {
    if (crashState.phase === 'betting') {
      crashState.countdown -= 0.1;
      if (crashState.countdown <= 0) {
        const resolved = resolveCrashPoint(Array.from(crashState.bets.values()));
        crashState.phase = 'flying';
        crashState.multiplier = 1.0;
        crashState.crashPoint = resolved.crashPoint;
        crashState.source = resolved.source;
      }
    } else if (crashState.phase === 'flying') {
      // Smooth exponential growth
      crashState.multiplier = Number((crashState.multiplier * 1.015 + 0.005).toFixed(2));
      if (crashState.multiplier >= crashState.crashPoint) {
        crashState.multiplier = crashState.crashPoint;
        crashState.phase = 'crashed';
        crashState.countdown = 3;

        db.prepare(
          'INSERT INTO game_rounds (game_key, round_code, result_json, source) VALUES (?, ?, ?, ?)'
        ).run('crash', crashState.roundCode, JSON.stringify({ crashPoint: crashState.crashPoint }), crashState.source);

        // Settle un-cashed bets as lost
        for (const [, b] of crashState.bets.entries()) {
          if (!b.cashedOut) {
            recordBet({
              userId: b.userId,
              gameKey: 'crash',
              roundCode: crashState.roundCode,
              betAmount: b.amount,
              payout: 0,
              choice: { action: 'crash_bet' },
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
          roundCode: generateSeriesPeriod('crash'),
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

app.get('/api/games/crash/state', requireAuth, (req, res) => {
  const recent = db.prepare(
    'SELECT round_code, result_json, created_at FROM game_rounds WHERE game_key = ? ORDER BY id DESC LIMIT 15'
  ).all('crash').map((r) => ({ ...r, result: JSON.parse(r.result_json) }));

  res.json({
    roundCode: crashState.roundCode,
    phase: crashState.phase,
    countdown: Math.max(0, Number(crashState.countdown.toFixed(1))),
    multiplier: crashState.multiplier,
    myBet: crashState.bets.get(req.user.id) || null,
    recent
  });
});

app.post('/api/games/crash/bet', requireAuth, (req, res) => {
  if (crashState.phase !== 'betting') {
    return res.status(400).json({ error: 'Betting is only open before takeoff' });
  }
  if (crashState.bets.has(req.user.id)) {
    return res.status(400).json({ error: 'You already placed a bet for this round' });
  }
  const check = validateAndDeductBet(req.user, 'crash', req.body.amount);
  if (check.error) return res.status(check.status).json({ error: check.error });

  const bet = {
    userId: req.user.id,
    username: req.user.username,
    amount: check.amount,
    winRateOverride: req.user.win_rate_override,
    cashedOut: false,
    cashoutMultiplier: null,
    payout: 0
  };
  crashState.bets.set(req.user.id, bet);
  res.json({ ok: true, bet });
});

app.post('/api/games/crash/cashout', requireAuth, (req, res) => {
  if (crashState.phase !== 'flying') {
    return res.status(400).json({ error: 'Cannot cash out right now' });
  }
  const bet = crashState.bets.get(req.user.id);
  if (!bet || bet.cashedOut) {
    return res.status(400).json({ error: 'No active bet to cash out' });
  }
  bet.cashedOut = true;
  bet.cashoutMultiplier = crashState.multiplier;
  bet.payout = Number((bet.amount * crashState.multiplier).toFixed(2));

  recordBet({
    userId: req.user.id,
    gameKey: 'crash',
    roundCode: crashState.roundCode,
    betAmount: bet.amount,
    payout: bet.payout,
    choice: { cashoutAt: bet.cashoutMultiplier },
    outcome: { cashedOut: true, multiplier: bet.cashoutMultiplier },
    status: 'won'
  });

  res.json({ ok: true, bet });
});

// ============================================================================
// Instant Game 3: Mines
// ============================================================================
const activeMinesSessions = new Map(); // userId -> { amount, minesCount, revealed: [], multiplier, cfgSnapshot }

app.get('/api/games/mines/state', requireAuth, (req, res) => {
  const session = activeMinesSessions.get(req.user.id);
  res.json({ session: session || null });
});

app.post('/api/games/mines/start', requireAuth, (req, res) => {
  if (activeMinesSessions.has(req.user.id)) {
    return res.status(400).json({ error: 'You already have an active Mines game' });
  }
  const minesCount = Number(req.body.minesCount || 3);
  if (minesCount < 1 || minesCount > 24) {
    return res.status(400).json({ error: 'Mines count must be between 1 and 24' });
  }
  const check = validateAndDeductBet(req.user, 'mines', req.body.amount);
  if (check.error) return res.status(check.status).json({ error: check.error });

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

app.post('/api/games/mines/reveal', requireAuth, (req, res) => {
  const session = activeMinesSessions.get(req.user.id);
  if (!session) {
    return res.status(400).json({ error: 'No active Mines game' });
  }
  const tileIndex = Number(req.body.tileIndex);
  if (tileIndex < 0 || tileIndex > 24 || session.revealed.includes(tileIndex)) {
    return res.status(400).json({ error: 'Invalid tile' });
  }

  const cfg = getGameConfig('mines');
  const { isMine, source } = shouldMineHit(cfg, req.user, session.minesCount, session.revealed.length);

  if (isMine) {
    activeMinesSessions.delete(req.user.id);
    recordBet({
      userId: req.user.id,
      gameKey: 'mines',
      roundCode: generateSeriesPeriod('mines'),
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
    recordBet({
      userId: req.user.id,
      gameKey: 'mines',
      roundCode: generateSeriesPeriod('mines'),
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

app.post('/api/games/mines/cashout', requireAuth, (req, res) => {
  const session = activeMinesSessions.get(req.user.id);
  if (!session || session.revealed.length === 0) {
    return res.status(400).json({ error: 'Reveal at least 1 safe gem before cashing out' });
  }
  const payout = Number((session.amount * session.multiplier).toFixed(2));
  activeMinesSessions.delete(req.user.id);

  recordBet({
    userId: req.user.id,
    gameKey: 'mines',
    roundCode: generateSeriesPeriod('mines'),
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
app.post('/api/games/dice/play', requireAuth, (req, res) => {
  const target = Number(req.body.target);
  const direction = req.body.direction === 'under' ? 'under' : 'over';
  if (Number.isNaN(target) || target < 2 || target > 98) {
    return res.status(400).json({ error: 'Target must be between 2 and 98' });
  }
  const check = validateAndDeductBet(req.user, 'dice', req.body.amount);
  if (check.error) return res.status(check.status).json({ error: check.error });

  const { roll, won, multiplier, source } = resolveDiceRoll(check.cfg, req.user, target, direction);
  const payout = won ? Number((check.amount * multiplier).toFixed(2)) : 0;

  recordBet({
    userId: req.user.id,
    gameKey: 'dice',
    roundCode: generateSeriesPeriod('dice'),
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
app.post('/api/games/wheel/spin', requireAuth, (req, res) => {
  const check = validateAndDeductBet(req.user, 'wheel', req.body.amount);
  if (check.error) return res.status(check.status).json({ error: check.error });

  const { segmentIndex, segment, source } = resolveSpinWheel(check.cfg, req.user);
  const payout = Number((check.amount * segment.multiplier).toFixed(2));
  const status = payout > 0 ? 'won' : 'lost';

  recordBet({
    userId: req.user.id,
    gameKey: 'wheel',
    roundCode: generateSeriesPeriod('wheel'),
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
app.post('/api/games/roulette/spin', requireAuth, (req, res) => {
  const bets = req.body.bets;
  if (!Array.isArray(bets) || bets.length === 0) {
    return res.status(400).json({ error: 'Place at least one bet on the roulette board' });
  }

  const totalAmount = bets.reduce((sum, b) => sum + Number(b.amount || 0), 0);
  const check = validateAndDeductBet(req.user, 'roulette', totalAmount);
  if (check.error) return res.status(check.status).json({ error: check.error });

  const { number, source } = resolveRouletteNumber(check.cfg, bets, req.user);
  const color = number === 0 ? 'green' : ROULETTE_REDS.has(number) ? 'red' : 'black';

  let totalPayout = 0;
  for (const b of bets) {
    totalPayout += calcRoulettePayout(b.betType, b.betValue, Number(b.amount), number);
  }
  totalPayout = Number(totalPayout.toFixed(2));

  const roundCode = generateSeriesPeriod('roulette');
  db.prepare(
    'INSERT INTO game_rounds (game_key, round_code, result_json, source) VALUES (?, ?, ?, ?)'
  ).run('roulette', roundCode, JSON.stringify({ number, color }), source);

  recordBet({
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
app.post('/api/games/k3/play', requireAuth, (req, res) => {
  const bets = req.body.bets;
  if (!Array.isArray(bets) || bets.length === 0) {
    return res.status(400).json({ error: 'Select at least one K3 bet' });
  }
  const totalAmount = bets.reduce((s, b) => s + Number(b.amount || 0), 0);
  const check = validateAndDeductBet(req.user, 'k3', totalAmount);
  if (check.error) return res.status(check.status).json({ error: check.error });

  const { dice, sum, source } = resolveK3(check.cfg, bets, req.user);
  let totalPayout = 0;
  for (const b of bets) totalPayout += calcK3Payout(b, dice);
  totalPayout = Number(totalPayout.toFixed(2));

  const roundCode = generateSeriesPeriod('k3');
  db.prepare('INSERT INTO game_rounds (game_key, round_code, result_json, source) VALUES (?, ?, ?, ?)').run(
    'k3', roundCode, JSON.stringify({ dice, sum }), source
  );
  recordBet({
    userId: req.user.id, gameKey: 'k3', roundCode, betAmount: totalAmount, payout: totalPayout,
    choice: bets, outcome: { dice, sum, source }, status: totalPayout > 0 ? 'won' : 'lost'
  });
  res.json({ roundCode, dice, sum, totalPayout });
});

app.post('/api/games/5d/play', requireAuth, (req, res) => {
  const bets = req.body.bets;
  if (!Array.isArray(bets) || bets.length === 0) {
    return res.status(400).json({ error: 'Select at least one 5D bet' });
  }
  const totalAmount = bets.reduce((s, b) => s + Number(b.amount || 0), 0);
  const check = validateAndDeductBet(req.user, '5d', totalAmount);
  if (check.error) return res.status(check.status).json({ error: check.error });

  const { digits, sum, source } = resolve5D(check.cfg, bets, req.user);
  let totalPayout = 0;
  for (const b of bets) totalPayout += calc5DPayout(b, digits);
  totalPayout = Number(totalPayout.toFixed(2));

  const roundCode = generateSeriesPeriod('5d');
  db.prepare('INSERT INTO game_rounds (game_key, round_code, result_json, source) VALUES (?, ?, ?, ?)').run(
    '5d', roundCode, JSON.stringify({ digits, sum }), source
  );
  recordBet({
    userId: req.user.id, gameKey: '5d', roundCode, betAmount: totalAmount, payout: totalPayout,
    choice: bets, outcome: { digits, sum, source }, status: totalPayout > 0 ? 'won' : 'lost'
  });
  res.json({ roundCode, digits, sum, totalPayout });
});

app.post('/api/games/trx/play', requireAuth, (req, res) => {
  const { betType, value, amount } = req.body;
  const check = validateAndDeductBet(req.user, 'trx_wingo', amount);
  if (check.error) return res.status(check.status).json({ error: check.error });

  const resWin = resolveColorPredictionResult([{ choice: { betType, value }, amount: check.amount, winRateOverride: req.user.win_rate_override }]);
  const payout = calcColorPredictionPayout({ betType, value }, check.amount, resWin.number, resWin.colors);
  const hash = Math.random().toString(16).slice(2, 10) + resWin.number;
  const blockHeight = 67800000 + Math.floor(Math.random() * 99999);
  const roundCode = generateSeriesPeriod('trx_wingo');

  db.prepare('INSERT INTO game_rounds (game_key, round_code, result_json, source) VALUES (?, ?, ?, ?)').run(
    'trx_wingo', roundCode, JSON.stringify({ ...resWin, blockHeight, hash }), resWin.source
  );
  recordBet({
    userId: req.user.id, gameKey: 'trx_wingo', roundCode, betAmount: check.amount, payout,
    choice: { betType, value }, outcome: { ...resWin, blockHeight, hash }, status: payout > 0 ? 'won' : 'lost'
  });
  res.json({ roundCode, ...resWin, blockHeight, hash, payout });
});

app.post('/api/games/motorace/play', requireAuth, (req, res) => {
  const bets = req.body.bets;
  if (!Array.isArray(bets) || bets.length === 0) {
    return res.status(400).json({ error: 'Select at least one MotoRace bet' });
  }
  const totalAmount = bets.reduce((s, b) => s + Number(b.amount || 0), 0);
  const check = validateAndDeductBet(req.user, 'motorace', totalAmount);
  if (check.error) return res.status(check.status).json({ error: check.error });

  const { ranking, source } = resolveMotoRace(check.cfg, bets, req.user);
  let totalPayout = 0;
  for (const b of bets) totalPayout += calcMotoRacePayout(b, ranking);
  totalPayout = Number(totalPayout.toFixed(2));

  const roundCode = generateSeriesPeriod('motorace');
  db.prepare('INSERT INTO game_rounds (game_key, round_code, result_json, source) VALUES (?, ?, ?, ?)').run(
    'motorace', roundCode, JSON.stringify({ ranking }), source
  );
  recordBet({
    userId: req.user.id, gameKey: 'motorace', roundCode, betAmount: totalAmount, payout: totalPayout,
    choice: bets, outcome: { ranking, source }, status: totalPayout > 0 ? 'won' : 'lost'
  });
  res.json({ roundCode, ranking, totalPayout });
});

// ============================================================================
// Admin Panel Routes
// ============================================================================
app.get('/api/admin/dashboard', requireAuth, requireAdmin, (req, res) => {
  const totalUsers = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'user'").get().c;
  const totalCoins = db.prepare("SELECT COALESCE(SUM(coins), 0) as s FROM users WHERE role = 'user'").get().s;
  const pendingDeposits = db.prepare(
    "SELECT COUNT(*) as c, COALESCE(SUM(amount), 0) as s FROM transactions WHERE type = 'deposit' AND status = 'pending'"
  ).get();
  const pendingWithdraws = db.prepare(
    "SELECT COUNT(*) as c, COALESCE(SUM(amount), 0) as s FROM transactions WHERE type = 'withdraw' AND status = 'pending'"
  ).get();
  const betStats = db.prepare(
    'SELECT COUNT(*) as totalBets, COALESCE(SUM(bet_amount), 0) as totalWagered, COALESCE(SUM(payout), 0) as totalPayout FROM bets'
  ).get();

  res.json({
    totalUsers,
    totalCoins,
    pendingDeposits,
    pendingWithdraws,
    totalBets: betStats.totalBets,
    totalWagered: betStats.totalWagered,
    houseProfit: Number((betStats.totalWagered - betStats.totalPayout).toFixed(2))
  });
});

app.get('/api/admin/notifications', requireAuth, requireAdmin, (req, res) => {
  const notifications = db.prepare(
    "SELECT * FROM notifications WHERE target_role = 'admin' ORDER BY id DESC LIMIT 50"
  ).all();
  const sentNotifications = db.prepare(
    "SELECT * FROM notifications WHERE target_role = 'user' ORDER BY id DESC LIMIT 50"
  ).all();
  res.json({ notifications, sentNotifications });
});

app.post('/api/admin/notifications/send', requireAuth, requireAdmin, (req, res) => {
  const { targetUserId, title, message, type = 'system' } = req.body;
  if (!title || !message) {
    return res.status(400).json({ error: 'Title and message are required' });
  }
  const uid = !targetUserId || targetUserId === 'all' ? null : Number(targetUserId);
  const info = db.prepare(
    'INSERT INTO notifications (target_role, target_user_id, type, title, message, meta_json) VALUES (?, ?, ?, ?, ?, ?)'
  ).run('user', uid, type, String(title).trim(), String(message).trim(), JSON.stringify({ sentByAdmin: true }));

  const notif = db.prepare('SELECT * FROM notifications WHERE id = ?').get(info.lastInsertRowid);
  if (uid === null) {
    io.emit('user:notification', notif);
  } else {
    io.to(`user:${uid}`).emit('user:notification', notif);
  }
  res.status(201).json({ notification: notif });
});

app.post('/api/admin/notifications/read', requireAuth, requireAdmin, (req, res) => {
  db.prepare("UPDATE notifications SET is_read = 1 WHERE target_role = 'admin'").run();
  res.json({ ok: true });
});

app.get('/api/admin/transactions', requireAuth, requireAdmin, (req, res) => {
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
  const transactions = db.prepare(sql).all(...params);
  res.json({ transactions });
});

app.post('/api/admin/transactions/:id/approve', requireAuth, requireAdmin, (req, res) => {
  const tx = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id);
  if (!tx) return res.status(404).json({ error: 'Transaction not found' });
  if (tx.status !== 'pending') return res.status(400).json({ error: 'Transaction already processed' });

  const adminNote = String(req.body.adminNote || 'Approved by Admin').trim();

  if (tx.type === 'deposit') {
    db.prepare('UPDATE users SET coins = coins + ?, total_deposited = total_deposited + ? WHERE id = ?').run(tx.amount, tx.amount, tx.user_id);
    emitWalletUpdate(tx.user_id);
    createNotification({
      targetRole: 'user',
      targetUserId: tx.user_id,
      type: 'deposit_approved',
      title: 'Coins Credited!',
      message: `Your deposit of ${tx.amount} coins has been approved and added to your wallet.`
    });
  } else if (tx.type === 'withdraw') {
    createNotification({
      targetRole: 'user',
      targetUserId: tx.user_id,
      type: 'withdraw_approved',
      title: 'Withdrawal Approved',
      message: `Your withdrawal of ${tx.amount} coins has been processed.`
    });
  }

  db.prepare(
    "UPDATE transactions SET status = 'approved', admin_note = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(adminNote, tx.id);

  res.json({ ok: true });
});

app.post('/api/admin/transactions/:id/reject', requireAuth, requireAdmin, (req, res) => {
  const tx = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id);
  if (!tx) return res.status(404).json({ error: 'Transaction not found' });
  if (tx.status !== 'pending') return res.status(400).json({ error: 'Transaction already processed' });

  const adminNote = String(req.body.adminNote || 'Rejected by Admin').trim();

  if (tx.type === 'withdraw') {
    // Refund locked coins back to user
    db.prepare('UPDATE users SET coins = coins + ? WHERE id = ?').run(tx.amount, tx.user_id);
    emitWalletUpdate(tx.user_id);
  }

  createNotification({
    targetRole: 'user',
    targetUserId: tx.user_id,
    type: tx.type === 'deposit' ? 'deposit_rejected' : 'withdraw_rejected',
    title: `${tx.type === 'deposit' ? 'Deposit' : 'Withdrawal'} Rejected`,
    message: `Your ${tx.type} of ${tx.amount} coins was rejected. Reason: ${adminNote}`
  });

  db.prepare(
    "UPDATE transactions SET status = 'rejected', admin_note = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(adminNote, tx.id);

  res.json({ ok: true });
});

// Payment Links CRUD
app.get('/api/admin/payment-links', requireAuth, requireAdmin, (req, res) => {
  const links = db.prepare('SELECT * FROM payment_links ORDER BY id DESC').all();
  res.json({ links });
});

app.post('/api/admin/payment-links', requireAuth, requireAdmin, (req, res) => {
  const { title, type, account_or_url, qr_url, instructions, min_amount, max_amount, is_active } = req.body;
  if (!title || !account_or_url) {
    return res.status(400).json({ error: 'Title and Payment Link/ID are required' });
  }
  const info = db.prepare(`
    INSERT INTO payment_links (title, type, account_or_url, qr_url, instructions, min_amount, max_amount, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    title,
    type || 'link',
    account_or_url,
    qr_url || '',
    instructions || '',
    Number(min_amount || 100),
    Number(max_amount || 100000),
    is_active === false ? 0 : 1
  );
  const link = db.prepare('SELECT * FROM payment_links WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ link });
});

app.put('/api/admin/payment-links/:id', requireAuth, requireAdmin, (req, res) => {
  const { title, type, account_or_url, qr_url, instructions, min_amount, max_amount, is_active } = req.body;
  db.prepare(`
    UPDATE payment_links
    SET title = ?, type = ?, account_or_url = ?, qr_url = ?, instructions = ?,
        min_amount = ?, max_amount = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    title,
    type,
    account_or_url,
    qr_url || '',
    instructions || '',
    Number(min_amount || 100),
    Number(max_amount || 100000),
    is_active ? 1 : 0,
    req.params.id
  );
  const link = db.prepare('SELECT * FROM payment_links WHERE id = ?').get(req.params.id);
  res.json({ link });
});

app.delete('/api/admin/payment-links/:id', requireAuth, requireAdmin, (req, res) => {
  db.prepare('DELETE FROM payment_links WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Admin Platform Settings (Joining Bonus, New User Win Rate, Min First Deposit for Withdraw)
app.get('/api/admin/settings', requireAuth, requireAdmin, (req, res) => {
  res.json({ settings: getPlatformSettings() });
});

app.put('/api/admin/settings', requireAuth, requireAdmin, (req, res) => {
  const { joining_bonus_coins, new_user_win_rate, min_first_deposit_for_withdraw } = req.body;
  if (joining_bonus_coins !== undefined) {
    setPlatformSetting('joining_bonus_coins', Math.max(0, Number(joining_bonus_coins)));
  }
  if (new_user_win_rate !== undefined) {
    setPlatformSetting('new_user_win_rate', Math.min(100, Math.max(0, Number(new_user_win_rate))));
  }
  if (min_first_deposit_for_withdraw !== undefined) {
    setPlatformSetting('min_first_deposit_for_withdraw', Math.max(0, Number(min_first_deposit_for_withdraw)));
  }
  res.json({ settings: getPlatformSettings() });
});

// User Configurations CRUD
app.get('/api/admin/users', requireAuth, requireAdmin, (req, res) => {
  const users = db.prepare(
    'SELECT id, username, email, role, coins, status, win_rate_override, max_bet, joining_bonus_received, total_wagered, total_deposited, created_at FROM users ORDER BY id DESC'
  ).all();
  res.json({ users });
});

app.put('/api/admin/users/:id', requireAuth, requireAdmin, (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });

  const { status, max_bet, win_rate_override, coinAdjustment, role, newPassword } = req.body;

  if (status) {
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, target.id);
  }
  if (max_bet !== undefined) {
    db.prepare('UPDATE users SET max_bet = ? WHERE id = ?').run(Number(max_bet), target.id);
  }
  if (win_rate_override !== undefined) {
    const val = win_rate_override === '' || win_rate_override === null ? null : Number(win_rate_override);
    db.prepare('UPDATE users SET win_rate_override = ? WHERE id = ?').run(val, target.id);
  }
  if (role && ['user', 'admin'].includes(role)) {
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, target.id);
  }
  if (newPassword && String(newPassword).length >= 6) {
    const hash = bcrypt.hashSync(String(newPassword), 10);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, target.id);
  }
  if (coinAdjustment && Number(coinAdjustment) !== 0) {
    const delta = Number(coinAdjustment);
    db.prepare('UPDATE users SET coins = MAX(0, coins + ?) WHERE id = ?').run(delta, target.id);
    db.prepare(`
      INSERT INTO transactions (user_id, type, amount, payment_method_name, reference_id, admin_note, status)
      VALUES (?, ?, ?, 'Admin Adjustment', 'ADMIN-ADJ', 'Manual balance adjustment by Admin', 'approved')
    `).run(target.id, delta > 0 ? 'admin_credit' : 'admin_debit', Math.abs(delta));
    emitWalletUpdate(target.id);
  }

  const updated = db.prepare(
    'SELECT id, username, email, role, coins, status, win_rate_override, max_bet, created_at FROM users WHERE id = ?'
  ).get(target.id);
  res.json({ user: updated });
});

// Game Result & Algorithm Control
app.get('/api/admin/games', requireAuth, requireAdmin, (req, res) => {
  const rows = db.prepare('SELECT * FROM game_configs').all();
  const games = rows.map((r) => ({
    ...r,
    is_enabled: Boolean(r.is_enabled),
    manual_next_result: r.manual_next_result ? JSON.parse(r.manual_next_result) : null,
    custom_params: r.custom_params ? JSON.parse(r.custom_params) : {}
  }));
  res.json({ games });
});

app.put('/api/admin/games/:gameKey', requireAuth, requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM game_configs WHERE game_key = ?').get(req.params.gameKey);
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

  db.prepare(`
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
  `).run(
    is_enabled !== undefined ? (is_enabled ? 1 : 0) : existing.is_enabled,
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
    req.params.gameKey
  );

  io.emit('games:config_updated', { gameKey: req.params.gameKey });
  res.json({ game: getGameConfig(req.params.gameKey) });
});

app.get('/api/admin/wingo/live', requireAuth, requireAdmin, (req, res) => {
  const cfg = getGameConfig('color_prediction');
  const custom = cfg?.custom_params || {};
  const variants = Object.entries(colorStates).map(([v, st]) => {
    const recent = db.prepare(
      'SELECT round_code, result_json, created_at FROM game_rounds WHERE game_key = ? ORDER BY id DESC LIMIT 5'
    ).all(`color_prediction_${v}`).map((r) => ({ ...r, result: JSON.parse(r.result_json) }));
    return {
      variant: v,
      duration: st.duration,
      roundCode: st.roundCode,
      secondsLeft: st.secondsLeft,
      betsCount: st.bets.length,
      totalStake: st.bets.reduce((s, b) => s + Number(b.amount || 0), 0),
      recent
    };
  });
  res.json({
    variants,
    variantOverrides: custom.variantOverrides || {},
    periodOverrides: custom.periodOverrides || {}
  });
});

app.post('/api/admin/wingo/override', requireAuth, requireAdmin, (req, res) => {
  const { variant, periodNumber, number } = req.body;
  const num = Number(number);
  if (Number.isNaN(num) || num < 0 || num > 9) {
    return res.status(400).json({ error: 'Number must be between 0 and 9' });
  }
  const cfg = getGameConfig('color_prediction');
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

  db.prepare('UPDATE game_configs SET custom_params = ?, updated_at = CURRENT_TIMESTAMP WHERE game_key = ?')
    .run(JSON.stringify(custom), 'color_prediction');
  io.emit('games:config_updated', { gameKey: 'color_prediction' });
  res.json({
    variantOverrides: custom.variantOverrides,
    periodOverrides: custom.periodOverrides
  });
});

app.delete('/api/admin/wingo/override', requireAuth, requireAdmin, (req, res) => {
  const { variant, periodNumber } = req.body || {};
  const cfg = getGameConfig('color_prediction');
  const custom = cfg?.custom_params ? { ...cfg.custom_params } : {};
  if (periodNumber && custom.periodOverrides) {
    delete custom.periodOverrides[String(periodNumber)];
  }
  if (variant && custom.variantOverrides) {
    delete custom.variantOverrides[variant];
  }
  db.prepare('UPDATE game_configs SET custom_params = ?, updated_at = CURRENT_TIMESTAMP WHERE game_key = ?')
    .run(JSON.stringify(custom), 'color_prediction');
  io.emit('games:config_updated', { gameKey: 'color_prediction' });
  res.json({
    variantOverrides: custom.variantOverrides || {},
    periodOverrides: custom.periodOverrides || {}
  });
});

app.get('/api/admin/bets', requireAuth, requireAdmin, (req, res) => {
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

  const bets = db.prepare(`
    SELECT b.*, u.username, u.phone
    FROM bets b
    LEFT JOIN users u ON u.id = b.user_id
    ${whereSql}
    ORDER BY b.id DESC
    LIMIT ?
  `).all(...params, maxRows).map((r) => ({
    ...r,
    choice: r.choice_json ? JSON.parse(r.choice_json) : {},
    outcome: r.outcome_json ? JSON.parse(r.outcome_json) : {}
  }));

  const summary = db.prepare(`
    SELECT
      COUNT(*) as totalBets,
      COALESCE(SUM(b.bet_amount), 0) as totalWagered,
      COALESCE(SUM(b.payout), 0) as totalPayout
    FROM bets b
    LEFT JOIN users u ON u.id = b.user_id
    ${whereSql}
  `).get(...params);

  res.json({
    bets,
    summary: {
      ...summary,
      houseNetProfit: Number((summary.totalWagered - summary.totalPayout).toFixed(2))
    }
  });
});

// ============================================================================
// Coupon & Promo Code Routes (User Redeem + Admin CRUD)
// ============================================================================
app.post('/api/promo/redeem', requireAuth, (req, res) => {
  const rawCode = String(req.body.code || '').trim().toUpperCase();
  if (!rawCode) return res.status(400).json({ error: 'Please enter a gift / promo code' });

  const promo = db.prepare('SELECT * FROM promo_codes WHERE UPPER(code) = ? AND is_active = 1').get(rawCode);
  if (!promo) return res.status(404).json({ error: 'Invalid or expired gift code' });
  if (promo.used_count >= promo.max_uses) {
    return res.status(400).json({ error: 'This gift code has reached its maximum usage limit' });
  }

  const already = db.prepare('SELECT id FROM promo_redemptions WHERE promo_id = ? AND user_id = ?').get(promo.id, req.user.id);
  if (already) {
    return res.status(400).json({ error: 'You have already redeemed this gift code' });
  }

  db.prepare('INSERT INTO promo_redemptions (promo_id, user_id, code, amount) VALUES (?, ?, ?, ?)').run(
    promo.id, req.user.id, promo.code, promo.bonus_coins
  );
  db.prepare('UPDATE promo_codes SET used_count = used_count + 1 WHERE id = ?').run(promo.id);
  db.prepare('UPDATE users SET coins = coins + ? WHERE id = ?').run(promo.bonus_coins, req.user.id);
  db.prepare(`
    INSERT INTO transactions (user_id, type, amount, payment_method_name, reference_id, admin_note, status)
    VALUES (?, 'admin_credit', ?, 'Gift / Promo Code', ?, 'Promo code redeemed', 'approved')
  `).run(req.user.id, promo.bonus_coins, promo.code);

  emitWalletUpdate(req.user.id);
  res.json({
    ok: true,
    code: promo.code,
    amount: promo.bonus_coins,
    message: `Gift code ${promo.code} redeemed! +₹${promo.bonus_coins} added to your wallet.`
  });
});

app.get('/api/promo/history', requireAuth, (req, res) => {
  const redemptions = db.prepare('SELECT * FROM promo_redemptions WHERE user_id = ? ORDER BY id DESC LIMIT 20').all(req.user.id);
  res.json({ redemptions });
});

app.get('/api/admin/promos', requireAuth, requireAdmin, (req, res) => {
  const promos = db.prepare('SELECT * FROM promo_codes ORDER BY id DESC').all();
  res.json({ promos });
});

app.post('/api/admin/promos', requireAuth, requireAdmin, (req, res) => {
  const code = String(req.body.code || '').trim().toUpperCase();
  const bonusCoins = Number(req.body.bonus_coins);
  const maxUses = Number(req.body.max_uses || 100);
  if (!code || !bonusCoins || bonusCoins <= 0) {
    return res.status(400).json({ error: 'Valid code and bonus amount are required' });
  }
  const exists = db.prepare('SELECT id FROM promo_codes WHERE UPPER(code) = ?').get(code);
  if (exists) return res.status(409).json({ error: 'Promo code already exists' });

  const info = db.prepare('INSERT INTO promo_codes (code, bonus_coins, max_uses, is_active) VALUES (?, ?, ?, 1)').run(
    code, bonusCoins, maxUses
  );
  const promo = db.prepare('SELECT * FROM promo_codes WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ promo });
});

app.put('/api/admin/promos/:id', requireAuth, requireAdmin, (req, res) => {
  const { is_active } = req.body;
  db.prepare('UPDATE promo_codes SET is_active = ? WHERE id = ?').run(is_active ? 1 : 0, req.params.id);
  res.json({ ok: true });
});

app.delete('/api/admin/promos/:id', requireAuth, requireAdmin, (req, res) => {
  db.prepare('DELETE FROM promo_redemptions WHERE promo_id = ?').run(req.params.id);
  db.prepare('DELETE FROM promo_codes WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Start Live Game Loops
startColorPredictionLoop();
startCrashLoop();

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Royal Casino Server running on http://localhost:${PORT}`);
});
