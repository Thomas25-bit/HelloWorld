// server.js — Express app + REST API for the Expense Tracker.
import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import db from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Allowed categories (kept in one place — easy to extend)
const CATEGORIES = [
  'Food', 'Transport', 'Housing', 'Entertainment',
  'Shopping', 'Health', 'Bills', 'Other',
];

// --- Helpers ---
const isValidDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const toCents = (n) => Math.round(Number(n) * 100);
const rowToDto = (r) => ({
  id: r.id,
  amount: r.amount_cents / 100,
  category: r.category,
  note: r.note,
  spentOn: r.spent_on,
  createdAt: r.created_at,
});

// --- API ---

// GET /api/categories
app.get('/api/categories', (_req, res) => res.json(CATEGORIES));

// GET /api/expenses?month=YYYY-MM (optional)
app.get('/api/expenses', (req, res) => {
  const { month } = req.query;
  let rows;
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    rows = db
      .prepare(
        `SELECT * FROM expenses
         WHERE spent_on LIKE ?
         ORDER BY spent_on DESC, id DESC`
      )
      .all(`${month}-%`);
  } else {
    rows = db
      .prepare('SELECT * FROM expenses ORDER BY spent_on DESC, id DESC')
      .all();
  }
  res.json(rows.map(rowToDto));
});

// POST /api/expenses
app.post('/api/expenses', (req, res) => {
  const { amount, category, note = '', spentOn } = req.body ?? {};

  const amountNum = Number(amount);
  if (!Number.isFinite(amountNum) || amountNum <= 0) {
    return res.status(400).json({ error: 'amount must be a positive number' });
  }
  if (!CATEGORIES.includes(category)) {
    return res.status(400).json({ error: 'invalid category' });
  }
  if (!isValidDate(spentOn)) {
    return res.status(400).json({ error: 'spentOn must be YYYY-MM-DD' });
  }
  if (typeof note !== 'string' || note.length > 200) {
    return res.status(400).json({ error: 'note too long' });
  }

  const result = db
    .prepare(
      `INSERT INTO expenses (amount_cents, category, note, spent_on)
       VALUES (?, ?, ?, ?)`
    )
    .run(toCents(amountNum), category, note.trim(), spentOn);

  const row = db.prepare('SELECT * FROM expenses WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(rowToDto(row));
});

// DELETE /api/expenses/:id
app.delete('/api/expenses/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'invalid id' });
  const r = db.prepare('DELETE FROM expenses WHERE id = ?').run(id);
  if (r.changes === 0) return res.status(404).json({ error: 'not found' });
  res.status(204).end();
});

// GET /api/summary?month=YYYY-MM (defaults to current month)
app.get('/api/summary', (req, res) => {
  let { month } = req.query;
  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    const now = new Date();
    month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  }

  const totalRow = db
    .prepare(
      `SELECT COALESCE(SUM(amount_cents), 0) AS total, COUNT(*) AS count
       FROM expenses WHERE spent_on LIKE ?`
    )
    .get(`${month}-%`);

  const byCategory = db
    .prepare(
      `SELECT category, SUM(amount_cents) AS total, COUNT(*) AS count
       FROM expenses WHERE spent_on LIKE ?
       GROUP BY category
       ORDER BY total DESC`
    )
    .all(`${month}-%`)
    .map((r) => ({ category: r.category, total: r.total / 100, count: r.count }));

  const byDay = db
    .prepare(
      `SELECT spent_on AS day, SUM(amount_cents) AS total
       FROM expenses WHERE spent_on LIKE ?
       GROUP BY spent_on
       ORDER BY spent_on ASC`
    )
    .all(`${month}-%`)
    .map((r) => ({ day: r.day, total: r.total / 100 }));

  res.json({
    month,
    total: totalRow.total / 100,
    count: totalRow.count,
    byCategory,
    byDay,
  });
});

app.listen(PORT, () => {
  console.log(`💸 Expense Tracker running at http://localhost:${PORT}`);
});
