import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { neon } from '@neondatabase/serverless';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load repo-root .env.local (created by `neon init`) and local .env
dotenv.config({ path: path.resolve(__dirname, '..', '.env.local') });
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config({ path: path.resolve(__dirname, '.env') });

const DATABASE_URL = process.env.DATABASE_URL;
export const isPostgres = Boolean(DATABASE_URL);

let neonSql = null;
let sqliteDb = null;

if (isPostgres) {
  neonSql = neon(DATABASE_URL);
} else {
  const { DatabaseSync } = await import('node:sqlite');
  const dbPath = process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : path.join(__dirname, 'casino.db');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  sqliteDb = new DatabaseSync(dbPath);
  sqliteDb.exec('PRAGMA journal_mode = WAL;');
  sqliteDb.exec('PRAGMA synchronous = NORMAL;');
  sqliteDb.exec('PRAGMA foreign_keys = ON;');
}

function toPgSql(sql) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

export const db = {
  async get(sql, params = []) {
    if (isPostgres) {
      const rows = await neonSql.query(toPgSql(sql), params);
      return rows[0] || null;
    }
    return sqliteDb.prepare(sql).get(...params) || null;
  },

  async all(sql, params = []) {
    if (isPostgres) {
      return await neonSql.query(toPgSql(sql), params);
    }
    return sqliteDb.prepare(sql).all(...params);
  },

  async run(sql, params = []) {
    if (isPostgres) {
      let pgSql = toPgSql(sql).trim();
      const isInsert = /^insert\s+/i.test(pgSql);
      if (isInsert && !/returning\s+/i.test(pgSql) && !/on\s+conflict/i.test(pgSql) && !/into\s+platform_settings/i.test(pgSql)) {
        pgSql = `${pgSql} RETURNING id`;
      }
      const rows = await neonSql.query(pgSql, params);
      return {
        lastInsertRowid: rows?.[0]?.id ?? null,
        changes: rows?.length ?? 0
      };
    }
    return sqliteDb.prepare(sql).run(...params);
  },

  async exec(sql) {
    if (isPostgres) {
      const stmts = sql.split(';').map((s) => s.trim()).filter(Boolean);
      for (const stmt of stmts) {
        await neonSql.query(stmt);
      }
      return;
    }
    return sqliteDb.exec(sql);
  }
};

export async function initDatabase() {
  if (isPostgres) {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        phone TEXT UNIQUE DEFAULT NULL,
        password_hash TEXT NOT NULL,
        invite_code TEXT DEFAULT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        coins DOUBLE PRECISION NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'active',
        win_rate_override DOUBLE PRECISION DEFAULT NULL,
        max_bet DOUBLE PRECISION NOT NULL DEFAULT 10000,
        joining_bonus_received DOUBLE PRECISION NOT NULL DEFAULT 0,
        total_wagered DOUBLE PRECISION NOT NULL DEFAULT 0,
        total_deposited DOUBLE PRECISION NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS platform_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS payment_links (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        type TEXT NOT NULL,
        account_or_url TEXT NOT NULL,
        qr_url TEXT DEFAULT '',
        instructions TEXT DEFAULT '',
        min_amount DOUBLE PRECISION NOT NULL DEFAULT 100,
        max_amount DOUBLE PRECISION NOT NULL DEFAULT 100000,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id),
        type TEXT NOT NULL,
        amount DOUBLE PRECISION NOT NULL,
        payment_method_name TEXT DEFAULT '',
        reference_id TEXT DEFAULT '',
        payout_details TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        admin_note TEXT DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        processed_at TIMESTAMP DEFAULT NULL
      );

      CREATE TABLE IF NOT EXISTS game_configs (
        game_key TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        is_enabled INTEGER NOT NULL DEFAULT 1,
        mode TEXT NOT NULL DEFAULT 'auto',
        algorithm TEXT NOT NULL DEFAULT 'house_edge',
        house_edge DOUBLE PRECISION NOT NULL DEFAULT 4.0,
        win_rate DOUBLE PRECISION NOT NULL DEFAULT 48.0,
        min_bet DOUBLE PRECISION NOT NULL DEFAULT 10,
        max_bet DOUBLE PRECISION NOT NULL DEFAULT 10000,
        manual_next_result TEXT DEFAULT NULL,
        custom_params TEXT DEFAULT '{}',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS game_rounds (
        id SERIAL PRIMARY KEY,
        game_key TEXT NOT NULL,
        round_code TEXT NOT NULL,
        result_json TEXT NOT NULL,
        source TEXT NOT NULL DEFAULT 'auto',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS bets (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id),
        game_key TEXT NOT NULL,
        round_code TEXT DEFAULT '',
        bet_amount DOUBLE PRECISION NOT NULL,
        payout DOUBLE PRECISION NOT NULL DEFAULT 0,
        net_profit DOUBLE PRECISION NOT NULL DEFAULT 0,
        choice_json TEXT NOT NULL,
        outcome_json TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id SERIAL PRIMARY KEY,
        target_role TEXT NOT NULL,
        target_user_id INTEGER DEFAULT NULL,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        meta_json TEXT DEFAULT '{}',
        is_read INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS promo_codes (
        id SERIAL PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        bonus_coins DOUBLE PRECISION NOT NULL,
        max_uses INTEGER NOT NULL DEFAULT 100,
        used_count INTEGER NOT NULL DEFAULT 0,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS promo_redemptions (
        id SERIAL PRIMARY KEY,
        promo_id INTEGER NOT NULL REFERENCES promo_codes(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        code TEXT NOT NULL,
        amount DOUBLE PRECISION NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(promo_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS referrals (
        id SERIAL PRIMARY KEY,
        referrer_id INTEGER NOT NULL REFERENCES users(id),
        referred_user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
        referral_code TEXT NOT NULL,
        bonus_coins DOUBLE PRECISION NOT NULL DEFAULT 50,
        status TEXT NOT NULL DEFAULT 'pending',
        admin_note TEXT DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        processed_at TIMESTAMP DEFAULT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_bets_user_id ON bets(user_id, id DESC);
      CREATE INDEX IF NOT EXISTS idx_bets_game_key ON bets(game_key, id DESC);
      CREATE INDEX IF NOT EXISTS idx_bets_round_code ON bets(round_code);
      CREATE INDEX IF NOT EXISTS idx_game_rounds_key_id ON game_rounds(game_key, id DESC);
      CREATE INDEX IF NOT EXISTS idx_game_rounds_code ON game_rounds(round_code);
      CREATE INDEX IF NOT EXISTS idx_tx_user_status ON transactions(user_id, status, id DESC);
      CREATE INDEX IF NOT EXISTS idx_notifs_target_read ON notifications(target_role, target_user_id, is_read, id DESC);
      CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_id, status, id DESC);
      CREATE INDEX IF NOT EXISTS idx_referrals_status ON referrals(status, id DESC);
    `);
  } else {
    await db.exec(`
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
        type TEXT NOT NULL,
        account_or_url TEXT NOT NULL,
        qr_url TEXT DEFAULT '',
        instructions TEXT DEFAULT '',
        min_amount REAL NOT NULL DEFAULT 100,
        max_amount REAL NOT NULL DEFAULT 100000,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        type TEXT NOT NULL,
        amount REAL NOT NULL,
        payment_method_name TEXT DEFAULT '',
        reference_id TEXT DEFAULT '',
        payout_details TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        admin_note TEXT DEFAULT '',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        processed_at TEXT DEFAULT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS game_configs (
        game_key TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        is_enabled INTEGER NOT NULL DEFAULT 1,
        mode TEXT NOT NULL DEFAULT 'auto',
        algorithm TEXT NOT NULL DEFAULT 'house_edge',
        house_edge REAL NOT NULL DEFAULT 4.0,
        win_rate REAL NOT NULL DEFAULT 48.0,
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

      CREATE TABLE IF NOT EXISTS referrals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        referrer_id INTEGER NOT NULL,
        referred_user_id INTEGER NOT NULL UNIQUE,
        referral_code TEXT NOT NULL,
        bonus_coins REAL NOT NULL DEFAULT 50,
        status TEXT NOT NULL DEFAULT 'pending',
        admin_note TEXT DEFAULT '',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        processed_at TEXT DEFAULT NULL,
        FOREIGN KEY (referrer_id) REFERENCES users(id),
        FOREIGN KEY (referred_user_id) REFERENCES users(id)
      );

      CREATE INDEX IF NOT EXISTS idx_bets_user_id ON bets(user_id, id DESC);
      CREATE INDEX IF NOT EXISTS idx_bets_game_key ON bets(game_key, id DESC);
      CREATE INDEX IF NOT EXISTS idx_bets_round_code ON bets(round_code);
      CREATE INDEX IF NOT EXISTS idx_game_rounds_key_id ON game_rounds(game_key, id DESC);
      CREATE INDEX IF NOT EXISTS idx_game_rounds_code ON game_rounds(round_code);
      CREATE INDEX IF NOT EXISTS idx_tx_user_status ON transactions(user_id, status, id DESC);
      CREATE INDEX IF NOT EXISTS idx_notifs_target_read ON notifications(target_role, target_user_id, is_read, id DESC);
      CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_id, status, id DESC);
      CREATE INDEX IF NOT EXISTS idx_referrals_status ON referrals(status, id DESC);
    `);
  }

  await seedDefaults();
  console.log(`Database initialized (${isPostgres ? 'Neon PostgreSQL' : 'Local SQLite'})`);
}

export async function getPlatformSettings() {
  const rows = await db.all('SELECT key, value FROM platform_settings');
  const map = {};
  for (const r of rows) map[r.key] = r.value;
  return {
    joining_bonus_coins: Number(map.joining_bonus_coins ?? 200),
    new_user_win_rate: Number(map.new_user_win_rate ?? 60),
    min_first_deposit_for_withdraw: Number(map.min_first_deposit_for_withdraw ?? 500),
    referral_bonus_coins: Number(map.referral_bonus_coins ?? 50)
  };
}

export async function setPlatformSetting(key, value) {
  await db.run(
    'INSERT INTO platform_settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP',
    [key, String(value)]
  );
}

async function seedDefaults() {
  const defaultSettings = {
    joining_bonus_coins: '200',
    new_user_win_rate: '60',
    min_first_deposit_for_withdraw: '500',
    referral_bonus_coins: '50'
  };
  for (const [k, v] of Object.entries(defaultSettings)) {
    await db.run('INSERT INTO platform_settings (key, value) VALUES (?, ?) ON CONFLICT DO NOTHING', [k, v]);
  }

  const promoCount = (await db.get('SELECT COUNT(*) as c FROM promo_codes'))?.c || 0;
  if (Number(promoCount) === 0) {
    await db.run('INSERT INTO promo_codes (code, bonus_coins, max_uses, is_active) VALUES (?, ?, ?, 1) ON CONFLICT DO NOTHING', ['91CLUB', 50, 500]);
    await db.run('INSERT INTO promo_codes (code, bonus_coins, max_uses, is_active) VALUES (?, ?, ?, 1) ON CONFLICT DO NOTHING', ['VIP100', 100, 200]);
  }

  const adminUser = (process.env.ADMIN_USERNAME || 'admin').trim();
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@91clubs.xyz').trim().toLowerCase();
  const adminPass = process.env.ADMIN_PASSWORD;
  const adminExists = await db.get('SELECT id FROM users WHERE role = ?', ['admin']);
  if (!adminExists) {
    const adminHash = bcrypt.hashSync(adminPass || 'admin123', 10);
    await db.run(
      'INSERT INTO users (username, email, password_hash, role, coins, status) VALUES (?, ?, ?, ?, ?, ?)',
      [adminUser, adminEmail, adminHash, 'admin', 1000000, 'active']
    );
  } else if (adminPass) {
    const adminHash = bcrypt.hashSync(adminPass, 10);
    await db.run(
      'UPDATE users SET username = ?, email = ?, password_hash = ? WHERE id = ?',
      [adminUser, adminEmail, adminHash, adminExists.id]
    );
  }

  const payCount = (await db.get('SELECT COUNT(*) as c FROM payment_links'))?.c || 0;
  if (Number(payCount) === 0) {
    await db.run(
      'INSERT INTO payment_links (title, type, account_or_url, qr_url, instructions, min_amount, max_amount, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ['UPI Instant Pay', 'upi', '91clubs@upi', '', 'Send exact amount via GPay, PhonePe, or Paytm and enter the 12-digit UTR number below.', 100, 50000, 1]
    );
    await db.run(
      'INSERT INTO payment_links (title, type, account_or_url, qr_url, instructions, min_amount, max_amount, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ['USDT (TRC20)', 'crypto', 'TX9kLm7pQ2vR8nW4xZ1aB3cD5eF6gH8jK9', '', 'Send USDT on TRON (TRC20) network only. Paste TxHash after sending.', 500, 100000, 1]
    );
  }

  const games = [
    { game_key: 'color_prediction', display_name: 'Color Prediction (Wingo)', mode: 'auto', algorithm: 'least_bet', house_edge: 5.0, win_rate: 45.0, custom_params: JSON.stringify({ roundDurationSec: 30 }) },
    { game_key: 'crash', display_name: 'Crash / Aviator', mode: 'auto', algorithm: 'house_edge', house_edge: 4.0, win_rate: 48.0, custom_params: JSON.stringify({ maxMultiplier: 50, instantCrashPct: 4 }) },
    { game_key: 'mines', display_name: 'Mines', mode: 'auto', algorithm: 'house_edge', house_edge: 4.0, win_rate: 46.0, custom_params: JSON.stringify({ gridSize: 25 }) },
    { game_key: 'dice', display_name: 'Dice Roll', mode: 'auto', algorithm: 'house_edge', house_edge: 3.0, win_rate: 48.5, custom_params: JSON.stringify({}) },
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
    { game_key: 'roulette', display_name: 'Number Roulette', mode: 'auto', algorithm: 'least_bet', house_edge: 5.0, win_rate: 45.0, custom_params: JSON.stringify({}) },
    { game_key: 'k3', display_name: 'K3 Lotre', mode: 'auto', algorithm: 'house_edge', house_edge: 5.0, win_rate: 45.0, custom_params: JSON.stringify({}) },
    { game_key: '5d', display_name: '5D Lotre', mode: 'auto', algorithm: 'house_edge', house_edge: 5.0, win_rate: 45.0, custom_params: JSON.stringify({}) },
    { game_key: 'trx_wingo', display_name: 'TRX Win Go', mode: 'auto', algorithm: 'least_bet', house_edge: 5.0, win_rate: 45.0, custom_params: JSON.stringify({}) },
    { game_key: 'motorace', display_name: 'MotoRace', mode: 'auto', algorithm: 'house_edge', house_edge: 5.0, win_rate: 45.0, custom_params: JSON.stringify({}) }
  ];

  for (const g of games) {
    await db.run(
      `INSERT INTO game_configs (game_key, display_name, is_enabled, mode, algorithm, house_edge, win_rate, min_bet, max_bet, custom_params)
       VALUES (?, ?, 1, ?, ?, ?, ?, 10, 10000, ?)
       ON CONFLICT DO NOTHING`,
      [g.game_key, g.display_name, g.mode, g.algorithm, g.house_edge, g.win_rate, g.custom_params]
    );
  }
}
