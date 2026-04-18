// app.js — Spend frontend.
// Talks to /api/* endpoints, renders the dashboard, table, and charts.

// ----- Tiny DOM helpers -----
const $ = (sel) => document.querySelector(sel);

// XSS-safe text rendering
function escapeHtml(s = '') {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// ----- Formatters -----
const money = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' });
const monthLabel = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString(undefined, { month: 'long', year: 'numeric' });
};
const dayLabel = (iso) => {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

// ----- Category styling -----
const CATEGORY_COLORS = {
  Food:          '#ef4444',
  Transport:     '#f59e0b',
  Housing:       '#8b5cf6',
  Entertainment: '#ec4899',
  Shopping:      '#06b6d4',
  Health:        '#10b981',
  Bills:         '#3b82f6',
  Other:         '#6b7280',
};
const colorFor = (c) => CATEGORY_COLORS[c] || '#6b7280';

// ----- State -----
const state = {
  month: currentMonth(),
  expenses: [],
  summary: null,
  search: '',
};

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// ----- API -----
const api = {
  categories: () => fetch('/api/categories').then((r) => r.json()),
  expenses:   (month) => fetch(`/api/expenses?month=${month}`).then((r) => r.json()),
  summary:    (month) => fetch(`/api/summary?month=${month}`).then((r) => r.json()),
  create:     (body) => fetch('/api/expenses', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(body),
                }),
  remove:     (id) => fetch(`/api/expenses/${id}`, { method: 'DELETE' }),
};

// ----- Toast -----
const toastEl = $('#toast');
let toastTimer;
function toast(msg, kind = 'info') {
  toastEl.textContent = msg;
  toastEl.classList.toggle('error', kind === 'error');
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

// ----- Charts -----
let categoryChart, dailyChart;

function ensureChartTheme() {
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  Chart.defaults.color = dark ? '#94a3b8' : '#64748b';
  Chart.defaults.borderColor = dark ? '#1f2a44' : '#e5e7eb';
  Chart.defaults.font.family = "'Inter', system-ui, sans-serif";
}

function renderCategoryChart(byCategory) {
  const empty = $('#category-empty');
  empty.hidden = byCategory.length > 0;
  const ctx = $('#categoryChart');

  const data = {
    labels: byCategory.map((c) => c.category),
    datasets: [{
      data: byCategory.map((c) => c.total),
      backgroundColor: byCategory.map((c) => colorFor(c.category)),
      borderWidth: 0,
      hoverOffset: 6,
    }],
  };

  if (categoryChart) { categoryChart.data = data; categoryChart.update(); return; }
  categoryChart = new Chart(ctx, {
    type: 'doughnut',
    data,
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: { position: 'right', labels: { boxWidth: 10, boxHeight: 10, padding: 12, usePointStyle: true } },
        tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${money.format(ctx.parsed)}` } },
      },
    },
  });
}

function renderDailyChart(byDay, month) {
  const empty = $('#daily-empty');
  empty.hidden = byDay.length > 0;
  const ctx = $('#dailyChart');

  // Fill missing days with 0 so the chart spans the whole month
  const [y, m] = month.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const map = Object.fromEntries(byDay.map((d) => [d.day, d.total]));
  const labels = [];
  const values = [];
  for (let i = 1; i <= daysInMonth; i++) {
    const iso = `${month}-${String(i).padStart(2, '0')}`;
    labels.push(String(i));
    values.push(map[iso] || 0);
  }

  const data = {
    labels,
    datasets: [{
      label: 'Spent',
      data: values,
      backgroundColor: '#4f46e5',
      borderRadius: 4,
      maxBarThickness: 18,
    }],
  };

  if (dailyChart) { dailyChart.data = data; dailyChart.update(); return; }
  dailyChart = new Chart(ctx, {
    type: 'bar',
    data,
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: { grid: { display: false } },
        y: { ticks: { callback: (v) => money.format(v).replace('.00', '') }, grid: { color: Chart.defaults.borderColor } },
      },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (ctx) => money.format(ctx.parsed.y) } },
      },
    },
  });
}

// ----- Render -----
function renderSummary(summary) {
  const { total, count, byCategory, month } = summary;
  $('#stat-total').textContent = money.format(total);
  $('#stat-total-sub').textContent = monthLabel(month);
  $('#stat-count').textContent = count;

  const [y, m] = month.split('-').map(Number);
  const now = new Date();
  const isCurrent = y === now.getFullYear() && m === now.getMonth() + 1;
  const days = isCurrent ? now.getDate() : new Date(y, m, 0).getDate();
  $('#stat-avg').textContent = money.format(days > 0 ? total / days : 0);
  $('#stat-avg-sub').textContent = `over ${days} day${days === 1 ? '' : 's'}`;

  const top = byCategory[0];
  $('#stat-top').textContent = top ? top.category : '—';
  $('#stat-top-sub').textContent = top ? money.format(top.total) : '—';

  $('#chart-month-chip').textContent = monthLabel(month);
}

function renderTable() {
  const tbody = $('#expense-rows');
  const empty = $('#table-empty');

  const q = state.search.toLowerCase().trim();
  const rows = q
    ? state.expenses.filter((e) =>
        e.category.toLowerCase().includes(q) || (e.note || '').toLowerCase().includes(q))
    : state.expenses;

  if (rows.length === 0) {
    tbody.innerHTML = '';
    empty.hidden = false;
    return;
  }
  empty.hidden = true;

  tbody.innerHTML = rows.map((e) => `
    <tr>
      <td>${dayLabel(e.spentOn)}</td>
      <td>
        <span class="cat-tag">
          <span class="cat-dot" style="background:${colorFor(e.category)}"></span>
          ${escapeHtml(e.category)}
        </span>
      </td>
      <td class="note-cell">${escapeHtml(e.note) || '<span style="color:var(--text-soft)">—</span>'}</td>
      <td class="num">${money.format(e.amount)}</td>
      <td class="num"><button class="row-delete" data-id="${e.id}" aria-label="Delete">Delete</button></td>
    </tr>
  `).join('');
}

// ----- Data flow -----
async function refresh() {
  const [expenses, summary] = await Promise.all([
    api.expenses(state.month),
    api.summary(state.month),
  ]);
  state.expenses = expenses;
  state.summary = summary;
  renderSummary(summary);
  renderCategoryChart(summary.byCategory);
  renderDailyChart(summary.byDay, state.month);
  renderTable();
}

// ----- Dialog -----
const dialog = $('#dialog');
const form = $('#expense-form');

async function populateCategories() {
  const cats = await api.categories();
  $('#f-category').innerHTML = cats.map((c) => `<option value="${c}">${c}</option>`).join('');
}

function openDialog() {
  $('#f-amount').value = '';
  $('#f-note').value = '';
  $('#f-date').value = new Date().toISOString().slice(0, 10);
  dialog.showModal();
  setTimeout(() => $('#f-amount').focus(), 50);
}

$('#add-btn').addEventListener('click', openDialog);
$('#empty-add').addEventListener('click', openDialog);
$('#dialog-close').addEventListener('click', () => dialog.close());
$('#dialog-cancel').addEventListener('click', () => dialog.close());

// Click outside to dismiss
dialog.addEventListener('click', (e) => {
  const r = dialog.getBoundingClientRect();
  const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  if (!inside) dialog.close();
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    amount: parseFloat($('#f-amount').value),
    category: $('#f-category').value,
    spentOn: $('#f-date').value,
    note: $('#f-note').value,
  };
  const res = await api.create(payload);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    toast(err.error || 'Failed to save', 'error');
    return;
  }
  dialog.close();
  toast('Expense added');
  await refresh();
});

// Delete (event delegation)
$('#expense-rows').addEventListener('click', async (e) => {
  const btn = e.target.closest('.row-delete');
  if (!btn) return;
  if (!confirm('Delete this expense?')) return;
  const res = await api.remove(btn.dataset.id);
  if (res.ok) { toast('Deleted'); refresh(); }
  else toast('Failed to delete', 'error');
});

// Search
$('#search').addEventListener('input', (e) => {
  state.search = e.target.value;
  renderTable();
});

// Month picker
const monthInput = $('#month');
monthInput.value = state.month;
monthInput.addEventListener('change', () => {
  if (!monthInput.value) return;
  state.month = monthInput.value;
  refresh();
});

// Keyboard shortcut: N
document.addEventListener('keydown', (e) => {
  if (e.key === 'n' && !e.metaKey && !e.ctrlKey && !e.altKey
      && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)
      && !dialog.open) {
    e.preventDefault();
    openDialog();
  }
});

// ----- Boot -----
ensureChartTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  ensureChartTheme();
  if (categoryChart) { categoryChart.destroy(); categoryChart = null; }
  if (dailyChart)    { dailyChart.destroy();    dailyChart = null; }
  refresh();
});

await populateCategories();
await refresh();
