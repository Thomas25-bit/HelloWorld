// db.js — SQLite database connection + schema for the Expense Tracker.
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const dbFile = process.env.DATABASE_FILE || './data/expenses.db';
fs.mkdirSync(path.dirname(dbFile), { recursive: true });

const db = new Database(dbFile);
db.pragma('journal_mode = WAL');

// Money is stored in CENTS (integer) to avoid floating-point bugs.
// Always convert: dollars * 100 -> cents on input, cents / 100 on output.
db.exec(`
  CREATE TABLE IF NOT EXISTS expenses (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
    category    TEXT    NOT NULL,
    note        TEXT    DEFAULT '',
    spent_on    TEXT    NOT NULL,                       -- ISO date 'YYYY-MM-DD'
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_expenses_spent_on ON expenses(spent_on);
  CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category);
`);

export default db;
