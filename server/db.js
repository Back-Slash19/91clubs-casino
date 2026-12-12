import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : path.join(__dirname, 'casino.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);

// Enable WAL mode, fast normal sync & foreign keys for high-throughput concurrency
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA synchronous = NORMAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT UNIQUE DEFAULT NULL,
      password_hash TEXT NOT NULL,
      invite_code TEXT DEFAULT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      coins REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      win_rate_override REAL DEFAULT NULL,
      max_bet REAL NOT NULL DEFAULT 10000,
      joining_bonus_received REAL NOT NULL DEFAULT 0,
      total_wagered REAL NOT NULL DEFAULT 0,
      total_deposited REAL NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS payment_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'upi',
      account_or_url TEXT NOT NULL,
      qr_url TEXT DEFAULT '',
      instructions TEXT DEFAULT '',
      min_amount REAL NOT NULL DEFAULT 100,
      max_amount REAL NOT NULL DEFAULT 100000,
      is_active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_method_id INTEGER DEFAULT NULL,
      payment_method_name TEXT DEFAULT '',
      reference_id TEXT DEFAULT '',
      user_note TEXT DEFAULT '',
      admin_note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS game_configs (
      game_key TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      is_enabled INTEGER NOT NULL DEFAULT 1,
      mode TEXT NOT NULL DEFAULT 'auto',
      algorithm TEXT NOT NULL DEFAULT 'house_edge',
      house_edge REAL NOT NULL DEFAULT 5.0,
      win_rate REAL NOT NULL DEFAULT 45.0,
      min_bet REAL NOT NULL DEFAULT 10,
      max_bet REAL NOT NULL DEFAULT 10000,
      manual_next_result TEXT DEFAULT NULL,
      custom_params TEXT DEFAULT '{}',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS game_rounds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_key TEXT NOT NULL,
      round_code TEXT NOT NULL,
      result_json TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'auto',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS bets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      game_key TEXT NOT NULL,
      round_code TEXT DEFAULT '',
      bet_amount REAL NOT NULL,
      payout REAL NOT NULL DEFAULT 0,
      net_profit REAL NOT NULL DEFAULT 0,
      choice_json TEXT NOT NULL,
      outcome_json TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      target_role TEXT NOT NULL,
      target_user_id INTEGER DEFAULT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      meta_json TEXT DEFAULT '{}',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS promo_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      bonus_coins REAL NOT NULL,
      max_uses INTEGER NOT NULL DEFAULT 100,
      used_count INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS promo_redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      promo_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      code TEXT NOT NULL,
      amount REAL NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(promo_id, user_id),
      FOREIGN KEY (promo_id) REFERENCES promo_codes(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
  `);

  // Safe migration for existing DBs
  const cols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!cols.includes('joining_bonus_received')) {
    db.exec('ALTER TABLE users ADD COLUMN joining_bonus_received REAL NOT NULL DEFAULT 0;');
  }
  if (!cols.includes('total_wagered')) {
    db.exec('ALTER TABLE users ADD COLUMN total_wagered REAL NOT NULL DEFAULT 0;');
  }
  if (!cols.includes('total_deposited')) {
    db.exec('ALTER TABLE users ADD COLUMN total_deposited REAL NOT NULL DEFAULT 0;');
  }
  if (!cols.includes('phone')) {
    db.exec('ALTER TABLE users ADD COLUMN phone TEXT DEFAULT NULL;');
  }
  if (!cols.includes('invite_code')) {
    db.exec('ALTER TABLE users ADD COLUMN invite_code TEXT DEFAULT NULL;');
  }

  // Performance indexes for high-volume bets, rounds, transactions & notifications
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_bets_user_id ON bets(user_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_bets_game_key ON bets(game_key, id DESC);
    CREATE INDEX IF NOT EXISTS idx_bets_round_code ON bets(round_code);
    CREATE INDEX IF NOT EXISTS idx_game_rounds_key_id ON game_rounds(game_key, id DESC);
    CREATE INDEX IF NOT EXISTS idx_game_rounds_code ON game_rounds(round_code);
    CREATE INDEX IF NOT EXISTS idx_tx_user_status ON transactions(user_id, status, id DESC);
    CREATE INDEX IF NOT EXISTS idx_notifs_target_read ON notifications(target_role, target_user_id, is_read, id DESC);
  `);

  seedDefaults();
}

export function getPlatformSettings() {
  const rows = db.prepare('SELECT key, value FROM platform_settings').all();
  const map = {};
  for (const r of rows) map[r.key] = r.value;
  return {
    joining_bonus_coins: Number(map.joining_bonus_coins ?? 200),
    new_user_win_rate: Number(map.new_user_win_rate ?? 60),
    min_first_deposit_for_withdraw: Number(map.min_first_deposit_for_withdraw ?? 500)
  };
}

export function setPlatformSetting(key, value) {
  db.prepare(
    'INSERT INTO platform_settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP'
  ).run(key, String(value));
}

function seedDefaults() {
  // Seed default platform settings
  const defaultSettings = {
    joining_bonus_coins: '200',
    new_user_win_rate: '60',
    min_first_deposit_for_withdraw: '500'
  };
  const insertSetting = db.prepare('INSERT OR IGNORE INTO platform_settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, v);
  }

  // Seed default promo / coupon codes
  const promoCount = db.prepare('SELECT COUNT(*) as c FROM promo_codes').get().c;
  if (promoCount === 0) {
    const insertPromo = db.prepare('INSERT INTO promo_codes (code, bonus_coins, max_uses, is_active) VALUES (?, ?, ?, 1)');
    insertPromo.run('91CLUB', 50, 500);
    insertPromo.run('VIP100', 100, 200);
  }

  // Seed default admin & demo user if not present
  const adminExists = db.prepare('SELECT id FROM users WHERE role = ?').get('admin');
  if (!adminExists) {
    const adminHash = bcrypt.hashSync('admin123', 10);
    db.prepare(
      'INSERT INTO users (username, email, password_hash, role, coins, status) VALUES (?, ?, ?, ?, ?, ?)'
    ).run('admin', 'admin@royalcasino.com', adminHash, 'admin', 1000000, 'active');
  }

  const demoExists = db.prepare('SELECT id FROM users WHERE username = ?').get('player1');
  if (!demoExists) {
    const userHash = bcrypt.hashSync('player123', 10);
    db.prepare(
      'INSERT INTO users (username, email, password_hash, role, coins, status) VALUES (?, ?, ?, ?, ?, ?)'
    ).run('player1', 'player1@royalcasino.com', userHash, 'user', 5000, 'active');
  }

  // Seed default payment links
  const payCount = db.prepare('SELECT COUNT(*) as c FROM payment_links').get().c;
  if (payCount === 0) {
    const insertPay = db.prepare(
      'INSERT INTO payment_links (title, type, account_or_url, qr_url, instructions, min_amount, max_amount, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertPay.run(
      'UPI Instant Pay',
      'upi',
      'royalcasino@upi',
      '',
      'Send exact amount via GPay, PhonePe, or Paytm and enter the 12-digit UTR number below.',
      100,
      50000,
      1
    );
    insertPay.run(
      'Payment Gateway Link',
      'link',
      'https://rzp.io/l/royal-casino-pay',
      '',
      'Click the link to complete payment via Card/NetBanking/UPI, then paste your Payment ID.',
      200,
      100000,
      1
    );
    insertPay.run(
      'USDT (TRC20)',
      'crypto',
      'TX9kLm7pQ2vR8nW4xZ1aB3cD5eF6gH8jK9',
      '',
      'Send USDT on TRON (TRC20) network only. 1 USDT = 85 Coins. Paste TxHash after sending.',
      500,
      500000,
      1
    );
  }

  // Seed 6 games with configurable algorithms
  const games = [
    {
      game_key: 'color_prediction',
      display_name: 'Color Prediction (Wingo)',
      mode: 'auto',
      algorithm: 'least_bet',
      house_edge: 5.0,
      win_rate: 45.0,
      custom_params: JSON.stringify({ roundDurationSec: 30 })
    },
    {
      game_key: 'crash',
      display_name: 'Crash / Aviator',
      mode: 'auto',
      algorithm: 'house_edge',
      house_edge: 4.0,
      win_rate: 48.0,
      custom_params: JSON.stringify({ maxMultiplier: 50, instantCrashPct: 4 })
    },
    {
      game_key: 'mines',
      display_name: 'Mines',
      mode: 'auto',
      algorithm: 'house_edge',
      house_edge: 4.0,
      win_rate: 46.0,
      custom_params: JSON.stringify({ gridSize: 25 })
    },
    {
      game_key: 'dice',
      display_name: 'Dice Roll',
      mode: 'auto',
      algorithm: 'house_edge',
      house_edge: 3.0,
      win_rate: 48.5,
      custom_params: JSON.stringify({})
    },
    {
      game_key: 'wheel',
      display_name: 'Spin Wheel',
      mode: 'auto',
      algorithm: 'house_edge',
      house_edge: 6.0,
      win_rate: 42.0,
      custom_params: JSON.stringify({
        segments: [
          { label: '0x', multiplier: 0, weight: 32, color: '#334155' },
          { label: '0.5x', multiplier: 0.5, weight: 22, color: '#ef4444' },
          { label: '1.5x', multiplier: 1.5, weight: 20, color: '#3b82f6' },
          { label: '2x', multiplier: 2, weight: 14, color: '#10b981' },
          { label: '3x', multiplier: 3, weight: 7, color: '#8b5cf6' },
          { label: '5x', multiplier: 5, weight: 4, color: '#f59e0b' },
          { label: '10x', multiplier: 10, weight: 1, color: '#ec4899' }
        ]
      })
    },
    {
      game_key: 'roulette',
      display_name: 'Number Roulette',
      mode: 'auto',
      algorithm: 'least_bet',
      house_edge: 5.0,
      win_rate: 45.0,
      custom_params: JSON.stringify({})
    },
    {
      game_key: 'k3',
      display_name: 'K3 Lotre',
      mode: 'auto',
      algorithm: 'house_edge',
      house_edge: 5.0,
      win_rate: 45.0,
      custom_params: JSON.stringify({})
    },
    {
      game_key: '5d',
      display_name: '5D Lotre',
      mode: 'auto',
      algorithm: 'house_edge',
      house_edge: 5.0,
      win_rate: 45.0,
      custom_params: JSON.stringify({})
    },
    {
      game_key: 'trx_wingo',
      display_name: 'TRX Win Go',
      mode: 'auto',
      algorithm: 'least_bet',
      house_edge: 5.0,
      win_rate: 45.0,
      custom_params: JSON.stringify({})
    },
    {
      game_key: 'motorace',
      display_name: 'MotoRace',
      mode: 'auto',
      algorithm: 'house_edge',
      house_edge: 5.0,
      win_rate: 45.0,
      custom_params: JSON.stringify({})
    }
  ];

  const insertGame = db.prepare(`
    INSERT OR IGNORE INTO game_configs
      (game_key, display_name, is_enabled, mode, algorithm, house_edge, win_rate, min_bet, max_bet, custom_params)
    VALUES (?, ?, 1, ?, ?, ?, ?, 10, 10000, ?)
  `);

  for (const g of games) {
    insertGame.run(
      g.game_key,
      g.display_name,
      g.mode,
      g.algorithm,
      g.house_edge,
      g.win_rate,
      g.custom_params
    );
  }
}
