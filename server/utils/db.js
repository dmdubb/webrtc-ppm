// server/utils/db.js
// SQLite database initializer – creates tables on first run.
import Database from 'better-sqlite3'
import { join } from 'path'
import { mkdirSync } from 'fs'

let _db = null

export const useDb = () => {
  if (_db) return _db

  const config = useRuntimeConfig()
  const dbPath = config.dbPath || './data/peercall.db'

  // Ensure directory exists
  const dir = dbPath.substring(0, dbPath.lastIndexOf('/'))
  if (dir) mkdirSync(dir, { recursive: true })

  _db = new Database(dbPath)
  _db.pragma('journal_mode = WAL')
  _db.pragma('foreign_keys = ON')

  initSchema(_db)
  return _db
}

/**
 * Create all tables if they don't exist.
 */
const initSchema = (db) => {
  db.exec(`
    -- Users ---------------------------------------------------------------
    CREATE TABLE IF NOT EXISTS users (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT    NOT NULL,
      email       TEXT    NOT NULL UNIQUE,
      password    TEXT    NOT NULL,
      role        TEXT    NOT NULL DEFAULT 'caller', -- 'caller' | 'host' | 'admin'
      wallet      REAL    NOT NULL DEFAULT 0.00,
      created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    -- Sessions -------------------------------------------------------------
    CREATE TABLE IF NOT EXISTS sessions (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id       TEXT    NOT NULL UNIQUE,
      host_id       INTEGER NOT NULL REFERENCES users(id),
      caller_id     INTEGER REFERENCES users(id),
      status        TEXT    NOT NULL DEFAULT 'waiting', -- 'waiting'|'active'|'ended'
      rate_per_min  REAL    NOT NULL DEFAULT 0.10,
      started_at    TEXT,
      ended_at      TEXT,
      total_seconds INTEGER NOT NULL DEFAULT 0,
      total_charged REAL    NOT NULL DEFAULT 0.00,
      created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    -- Billing events -------------------------------------------------------
    CREATE TABLE IF NOT EXISTS billing_events (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id  INTEGER NOT NULL REFERENCES sessions(id),
      user_id     INTEGER NOT NULL REFERENCES users(id),
      amount      REAL    NOT NULL,
      balance     REAL    NOT NULL,  -- balance after this event
      seconds     INTEGER NOT NULL,  -- interval seconds charged
      event_type  TEXT    NOT NULL,  -- 'meter' | 'refund' | 'topup'
      created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    -- Wallet top-ups -------------------------------------------------------
    CREATE TABLE IF NOT EXISTS topups (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id         INTEGER NOT NULL REFERENCES users(id),
      amount_usd      REAL    NOT NULL,
      amount_eth      REAL,
      amount_wei      TEXT,                  -- store as string to preserve precision
      tx_hash         TEXT    UNIQUE,        -- on-chain tx hash
      wallet_address  TEXT,                  -- depositing wallet
      status          TEXT    NOT NULL DEFAULT 'pending', -- 'pending'|'confirmed'|'failed'
      created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
    );
  `)
}
