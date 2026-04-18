# 💸 Spend — Personal Expense Tracker

A clean, full-stack expense tracker. My first real web project — built to learn web development end-to-end.

![tech](https://img.shields.io/badge/stack-Node.js%20·%20Express%20·%20SQLite%20·%20Chart.js-4f46e5)

---

## ✨ Features

- ➕ Add expenses with amount, category, date, and note
- 📅 Filter by month
- 🔍 Search by category or note
- 📊 Beautiful summary cards (total, count, daily average, top category)
- 🧁 Doughnut chart: spending by category
- 📈 Bar chart: daily spend across the month
- 🌗 Polished light **and** dark theme (follows your OS)
- ⌨️ Press <kbd>N</kbd> to add an expense

---

## 🧱 Tech stack

| Layer       | Tool                   | Why                                                  |
| ----------- | ---------------------- | ---------------------------------------------------- |
| Frontend    | HTML + CSS + vanilla JS | Learn the fundamentals before reaching for frameworks |
| Charts      | Chart.js (CDN)         | Industry-standard, simple API                         |
| Backend     | Node.js + Express      | Tiny, popular, perfect for REST APIs                  |
| Database    | SQLite (`better-sqlite3`) | Zero-config, single file, real SQL                 |
| Config      | `dotenv`               | Keep configuration out of code                        |

---

## 🚀 Getting started

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Open <http://localhost:3000> 🎉

---

## 📁 Project structure

```
HelloWorld/
├── public/             # Frontend (served by Express)
│   ├── index.html      # App shell + dialog
│   ├── styles.css      # Design system (tokens, layout, components)
│   └── app.js          # State, fetch, charts, interactions
├── data/               # SQLite DB (gitignored)
├── db.js               # Database setup + schema
├── server.js           # Express app + REST API
├── .env.example        # Template for env vars
└── package.json
```

---

## 🌐 REST API

| Method | Path                       | Purpose                              |
| ------ | -------------------------- | ------------------------------------ |
| GET    | `/api/categories`          | List allowed categories              |
| GET    | `/api/expenses?month=YYYY-MM` | List expenses (optionally filtered) |
| POST   | `/api/expenses`            | Create an expense                    |
| DELETE | `/api/expenses/:id`        | Delete an expense                    |
| GET    | `/api/summary?month=YYYY-MM` | Totals + breakdown for the month    |

---

## 🧠 Things you'll learn from reading this code

- **Money in cents (integers)** — never use floats for money. See `db.js` and `toCents()` in `server.js`.
- **Parameterized SQL queries** — `?` placeholders prevent SQL injection.
- **HTML escaping** — `escapeHtml()` in `app.js` prevents XSS.
- **Validation at the boundary** — every POST validates input before touching the DB.
- **Design tokens** — CSS custom properties (`--brand-500`, `--surface`, etc.) make theming trivial.
- **`prefers-color-scheme`** — the UI adapts to OS dark mode automatically.
- **Event delegation** — one listener on the `<tbody>` handles every delete button.

---

## 🎯 Learning roadmap

Tackle these one by one — each teaches something new:

1. **Read every file** and trace one click → fetch → Express → SQL → response → DOM update.
2. **Edit expenses** — add `PUT /api/expenses/:id` and an edit dialog.
3. **Monthly budget** — set a budget per month, show progress bar + warning when over.
4. **Export to CSV** — endpoint that streams a `.csv` of the current month.
5. **Tests** — write a few with `node:test` and `supertest`.
6. **PostgreSQL** — swap SQLite for Postgres to learn a production database.
7. **Deploy** — host free on [Render](https://render.com) or [Railway](https://railway.app).
8. **User accounts** — sign up / log in (`bcrypt` + sessions or JWT).
9. **CI** — GitHub Actions running your tests on every push.

---

## 🔐 Security 101

- ❌ Never commit `.env` or `*.db` (already in `.gitignore`).
- ❌ Never concatenate user input into SQL — always use `?` parameters.
- ❌ Never inject untrusted strings as HTML — escape them first.
- ✅ Always validate input at API boundaries (length, type, allowed values).

Happy hacking! 💻
