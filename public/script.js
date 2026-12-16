/* ─── SpendSmart AI — Frontend Script ─── */
'use strict';

const API = '/api';
const $ = id => document.getElementById(id);

// ── Session ID (persist across refreshes) ──────────────────────────────────
function getSessionId() {
  let id = localStorage.getItem('ss_session');
  if (!id) {
    id = 'ss_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
    localStorage.setItem('ss_session', id);
  }
  return id;
}
let SESSION_ID = getSessionId();

// ── State ───────────────────────────────────────────────────────────────────

// ── Auth & Token Injection ───────────────────────────────────────────────────
const nativeFetch = window.fetch.bind(window);
window.fetch = (url, opts = {}) => {
  if (typeof url === 'string' && url.startsWith('/api')) {
    const token = localStorage.getItem('ss_token');
    if (token) {
      opts.headers = { ...(opts.headers || {}), Authorization: 'Bearer ' + token };
    }
  }
  return nativeFetch(url, opts);
};

function setUserDisplay(name) {
  const displayName = (name && name.trim()) ? name.trim() : 'there';
  if ($('dash-name')) $('dash-name').textContent = displayName;
  const av = document.querySelector('.user-pill-avatar');
  if (av) av.textContent = displayName === 'there' ? 'S' : displayName[0].toUpperCase();
}

function syncAuthButton() {
  const btn = $('btn-auth-action');
  if (!btn) return;
  const hasToken = !!localStorage.getItem('ss_token');
  btn.textContent = hasToken ? 'Log Out' : 'Sign In';
}

$('btn-auth-action')?.addEventListener('click', () => {
  if (localStorage.getItem('ss_token')) {
    localStorage.removeItem('ss_token');
    localStorage.removeItem('ss_session');
    localStorage.removeItem('ss_user_name');
    window.location.href = '/login';
  } else {
    window.location.href = '/login';
  }
});

async function activateDemoSession() {
  try {
    const r = await fetch('/api/auth/demo', { method: 'POST' });
    const data = await r.json();
    if (!r.ok) throw new Error(data.message || 'Demo login failed');
    localStorage.setItem('ss_token', data.data.token);
    localStorage.setItem('ss_session', data.data.user.sessionId);
    if (data.data.user.name) { localStorage.setItem('ss_user_name', data.data.user.name); setUserDisplay(data.data.user.name); }
    SESSION_ID = data.data.user.sessionId;
    syncAuthButton();
  const cachedName = localStorage.getItem('ss_user_name');
  if (cachedName) setUserDisplay(cachedName);
    await loadProfile();
  await loadChatHistory();
    toast('Demo workspace loaded', 'info');
  } catch (err) {
    applyDemoData();
  }
}

let state = {
  user: null,
  analysis: null,
  chatLang: 'en',
  chatLoading: false,
  hasProfile: false,
};

const DEMO_PROFILE = {
  name: 'Aarav',
  language: 'en',
  income: 85000,
  expenses: {
    rent: 25000,
    food: 9000,
    travel: 4500,
    shopping: 5000,
    bills: 6500,
    emi: 7000,
    others: 3500,
  },
  savingsGoal: {
    targetAmount: 300000,
    targetMonths: 18,
    description: 'Emergency fund + travel',
  },
};

// ── Utilities ───────────────────────────────────────────────────────────────
const fmt = n => '₹' + Number(n || 0).toLocaleString('en-IN');
const pct = n => (Number(n || 0) * 100).toFixed(1) + '%';
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toast(msg, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = msg;
  $('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function showSection(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  $(`page-${name}`).classList.add('active');
  $(`nav-${name}`)?.classList.add('active');
  if (name === 'dashboard') setOnboardingState(!state.hasProfile);
  if (name === 'history') loadHistory();
  if (name === 'transactions') loadTransactions();
  if (name === 'budgets') loadBudgets();
  // Close mobile sidebar
  $('sidebar').classList.remove('open');
}

// ── Nav wiring ──────────────────────────────────────────────────────────────
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => showSection(btn.dataset.section));
});
$('hamburger').addEventListener('click', () => $('sidebar').classList.toggle('open'));

// ── Session display ─────────────────────────────────────────────────────────
if ($('session-display')) $('session-display').textContent = SESSION_ID.slice(0, 22) + '…';

// ── Health Check ────────────────────────────────────────────────────────────
async function checkHealth() {
  try {
    const r = await fetch(`${API.replace('/api', '')}/health`);
    const data = await r.json();
    if (data.success) {
      const dot = document.querySelector('.status-dot');
      const txt = document.querySelector('.status-text');
      dot.classList.add('connected');
      txt.textContent = 'API Connected ✓';
    }
  } catch {
    const st = document.querySelector('.status-text'); if (st) st.textContent = 'API Offline';
  }
}
checkHealth();

// ── Load saved profile into form ────────────────────────────────────────────
async function loadChatHistory() {
  try {
    const r = await fetch(`${API}/chat/history?sessionId=${encodeURIComponent(SESSION_ID)}`);
    if (!r.ok) return;
    const json = await r.json();
    const turns = json.data || [];
    if (!turns.length) return;
    hideSuggestions();
    turns.forEach(t => {
      (t.messages || []).forEach(m => addBubble(m.role, m.content));
    });
  } catch {}
}

async function loadProfile() {
  try {
    const r = await fetch(`${API}/user/${SESSION_ID}`);
    if (!r.ok) {
      state.user = null;
      state.hasProfile = false;
      setOnboardingState(true);
      return;
    }
    const { data } = await r.json();
    state.user = data;
    state.hasProfile = true;
    fillForm(data);
    updateDashboardStats(data);
    updatePreview();
    setOnboardingState(false);
  } catch {
    state.user = null;
    state.hasProfile = false;
    setOnboardingState(true);
  }
}

function fillForm(u) {
  if (!u) return;
  $('inp-name').value = u.name || '';
  $('inp-language').value = u.language || 'en';
  $('inp-income').value = u.income || '';
  const e = u.expenses || {};
  ['rent','food','travel','shopping','bills','emi','others'].forEach(k => {
    const el = document.querySelector(`[data-key="${k}"]`);
    if (el) el.value = e[k] || '';
  });
  if (u.savingsGoal) {
    $('inp-goal-amount').value = u.savingsGoal.targetAmount || '';
    $('inp-goal-months').value = u.savingsGoal.targetMonths || '';
    $('inp-goal-desc').value = u.savingsGoal.description || '';
  }
  setUserDisplay(u.name);
  if (u.name) localStorage.setItem('ss_user_name', u.name);
}

function setOnboardingState(showOnboarding) {
  const onboarding = $('onboarding-panel');
  const subtitle = $('dashboard-subtitle');
  const sections = ['dash-stats', 'status-banner', 'dashboard-grid', 'tips-card'];

  onboarding?.classList.toggle('hidden', !showOnboarding);
  sections.forEach(id => $(id)?.classList.toggle('hidden', showOnboarding));

  if (showOnboarding) {
    $('dash-name').textContent = 'there';
    if (subtitle) subtitle.textContent = 'Start with your profile to unlock your dashboard insights.';
    $('status-banner').classList.add('hidden');
  } else if (subtitle) {
    subtitle.textContent = "Here's your financial snapshot for this month";
  }
}

function applyDemoData() {
  fillForm(DEMO_PROFILE);
  updatePreview();
  showSection('profile');
  toast('Demo data loaded in the form. Review and save to continue.', 'info');
}

// ── Live preview on profile form ────────────────────────────────────────────
function getFormExpenses() {
  const exp = {};
  document.querySelectorAll('.expense-input').forEach(el => {
    exp[el.dataset.key] = parseFloat(el.value) || 0;
  });
  return exp;
}

function updatePreview() {
  const income = parseFloat($('inp-income').value) || 0;
  const exp = getFormExpenses();
  const total = Object.values(exp).reduce((a, b) => a + b, 0);
  const savings = income - total;
  const rate = income > 0 ? Math.max(0, (savings / income) * 100) : 0;

  $('prev-expenses').textContent = fmt(total);
  $('prev-savings').textContent = fmt(savings);
  $('prev-savings').className = savings >= 0 ? 'positive' : 'negative';
  $('prev-rate').textContent = rate.toFixed(1) + '%';
  $('prev-meter').style.width = Math.min(100, rate) + '%';

  let status = 'Enter your details →';
  let color = 'var(--primary)';
  if (income > 0) {
    const r = total / income;
    if (r >= 1) { status = '🔴 Critical — Overspending!'; color = 'var(--danger)'; }
    else if (r >= 0.8) { status = '🟡 Warning — High Spending'; color = 'var(--warning)'; }
    else { status = '🟢 Safe — Good Balance'; color = 'var(--success)'; }
  }
  $('prev-status').textContent = status;
  $('prev-status').style.color = color;
  $('prev-status').style.background = color + '18';
}

$('inp-income').addEventListener('input', updatePreview);
document.querySelectorAll('.expense-input').forEach(el => el.addEventListener('input', updatePreview));

// ── Save Profile ─────────────────────────────────────────────────────────────
$('profile-form').addEventListener('submit', async e => {
  e.preventDefault();
  const income = parseFloat($('inp-income').value);
  if (isNaN(income) || income < 0 || income > 100000000) { toast('Please enter an income between ₹0 and ₹10,00,00,000.', 'error'); return; }

  const btn = $('btn-save-profile');
  btn.disabled = true;
  btn.querySelector('.btn-text').textContent = 'Saving…';

  const payload = {
    sessionId: SESSION_ID,
    name: $('inp-name').value.trim() || 'User',
    income,
    language: $('inp-language').value,
    expenses: getFormExpenses(),
    savingsGoal: {
      targetAmount: parseFloat($('inp-goal-amount').value) || 0,
      targetMonths: parseInt($('inp-goal-months').value) || 12,
      description: $('inp-goal-desc').value.trim(),
    },
  };

  try {
    const r = await fetch(`${API}/user/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.message || 'Failed to save');

    state.user = data.data.user;
    state.hasProfile = true;
    toast('Profile saved successfully! ✓', 'success');
    setUserDisplay(payload.name);
    localStorage.setItem('ss_user_name', payload.name);
    updateDashboardStats(state.user);
    renderExpenseChart(state.user);
    setOnboardingState(false);
    showSection('dashboard');
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.querySelector('.btn-text').textContent = 'Save & Calculate';
  }
});

// ── Dashboard Stats ──────────────────────────────────────────────────────────
function updateDashboardStats(user) {
  if (!user) return;
  const e = user.expenses || {};
  const total = ['rent','food','travel','shopping','bills','emi','others'].reduce((a,k) => a + (e[k]||0), 0);
  const savings = (user.income||0) - total;

  $('dash-income').textContent = fmt(user.income);
  $('dash-expenses').textContent = fmt(total);
  $('dash-savings').textContent = fmt(savings);
  $('dash-health').textContent = state.analysis ? state.analysis.mlPrediction : '—';

  renderExpenseChart(user);
}

// ── Expense Chart (bar) ──────────────────────────────────────────────────────
const CHART_COLORS = [
  '#064e4b',
  '#d8f846',
  '#0f766e',
  '#94a3b8',
  '#f59e0b',
  '#ef4444',
  '#3b82f6',
];
const EXPENSE_LABELS = { rent:'Rent', food:'Food', travel:'Travel', shopping:'Shopping', bills:'Bills', emi:'EMI', others:'Others' };
let expenseChartInstance = null;
let forecastChartInstance = null;

function renderExpenseChart(user) {
  const e = user.expenses || {};
  const entries = Object.entries(EXPENSE_LABELS)
    .map(([k,label]) => ({ key:k, label, value: e[k]||0 }))
    .filter(x => x.value > 0)
    .sort((a,b) => b.value - a.value);

  const total = entries.reduce((a,x) => a + x.value, 0);
  $('chart-total').textContent = fmt(total);

  const wrap = $('expense-chart');
  if (expenseChartInstance) {
    expenseChartInstance.destroy();
    expenseChartInstance = null;
  }

  if (!entries.length) {
    wrap.innerHTML = '<div class="empty-chart"><p>Enter your profile data to see the expense breakdown</p></div>';
    $('chart-legend').innerHTML = '';
    return;
  }

  if (typeof window.Chart === 'function') {
    wrap.innerHTML = '<div class="chart-canvas-box"><canvas id="expense-doughnut-canvas"></canvas></div>';
    const ctx = document.getElementById('expense-doughnut-canvas').getContext('2d');
    expenseChartInstance = new window.Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: entries.map(x => x.label),
        datasets: [{
          data: entries.map(x => x.value),
          backgroundColor: entries.map((_, i) => CHART_COLORS[i % CHART_COLORS.length]),
          borderColor: '#ffffff',
          borderWidth: 2,
          hoverOffset: 4,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '66%',
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (c) => ' ' + c.label + ': ' + fmt(c.raw) + ' (' + (total > 0 ? ((c.raw / total) * 100).toFixed(1) : 0) + '%)',
            },
          },
        },
      },
    });
  } else {
    const max = entries[0].value;
    wrap.innerHTML = entries.map((x, i) => `
      <div class="chart-bar-row">
        <div class="chart-bar-label">${x.label}</div>
        <div class="chart-bar-track">
          <div class="chart-bar-fill" style="width:${(x.value/max*100).toFixed(1)}%;background:${CHART_COLORS[i % CHART_COLORS.length]}">
            <span>${fmt(x.value)}</span>
          </div>
        </div>
      </div>`).join('');
  }

  $('chart-legend').innerHTML = entries.map((x,i) => `
    <div class="legend-item">
      <div class="legend-dot" style="background:${CHART_COLORS[i % CHART_COLORS.length]}"></div>
      ${x.label} (${total>0?((x.value/total)*100).toFixed(0):0}%)
    </div>`).join('');
}

// ── Forecast Bars ────────────────────────────────────────────────────────────
function renderForecast(forecast) {
  if (!forecast || !forecast.length) return;
  const months = ['M+1','M+2','M+3','M+4','M+5','M+6'];
  const container = $('forecast-bars');

  if (forecastChartInstance) {
    forecastChartInstance.destroy();
    forecastChartInstance = null;
  }

  if (typeof window.Chart === 'function') {
    container.innerHTML = '<div class="chart-canvas-box"><canvas id="forecast-bar-canvas"></canvas></div>';
    const ctx = document.getElementById('forecast-bar-canvas').getContext('2d');
    const maxVal = Math.max(...forecast);
    forecastChartInstance = new window.Chart(ctx, {
      type: 'bar',
      data: {
        labels: months,
        datasets: [{
          label: 'Projected Monthly Savings',
          data: forecast,
          backgroundColor: forecast.map(v => v === maxVal ? '#064e4b' : '#e2e8e8'),
          hoverBackgroundColor: '#d8f846',
          borderRadius: 8,
          maxBarThickness: 32,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (c) => ' ' + fmt(c.raw),
            },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#708282', font: { weight: '600' } } },
          y: {
            beginAtZero: true,
            grid: { color: '#eef2f2' },
            ticks: {
              color: '#708282',
              callback: (v) => '₹' + Number(v).toLocaleString('en-IN'),
            },
          },
        },
      },
    });
    return;
  }

  const max = Math.max(...forecast, 1);
  container.innerHTML = forecast.map((val, i) => `
    <div class="forecast-bar-wrap">
      <div class="forecast-val">${fmt(val)}</div>
      <div class="forecast-bar-col">
        <div class="forecast-bar" style="height:${(val/max*100).toFixed(0)}%"></div>
      </div>
      <div class="forecast-label">${months[i]}</div>
    </div>`).join('');
}

// ── Run Analysis ─────────────────────────────────────────────────────────────
async function runAnalysis() {
  if (!state.user) {
    toast('Please save your financial profile first.', 'error');
    showSection('profile');
    return;
  }

  $('analysis-placeholder').classList.add('hidden');
  $('analysis-results').classList.add('hidden');
  $('analysis-loading').classList.remove('hidden');

  try {
    const r = await fetch(`${API}/analysis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: SESSION_ID }),
    });
    const json = await r.json();
    if (!r.ok) throw new Error(json.message || 'Analysis failed');

    const { analysis, aiSummary } = json.data;
    state.analysis = analysis;

    // Status banner
    const banner = $('status-banner');
    banner.classList.remove('hidden','safe','warning','critical');
    banner.classList.add(analysis.status);
    const icons = { safe:'🟢', warning:'🟡', critical:'🔴' };
    $('banner-icon').textContent = icons[analysis.status];
    $('banner-title').textContent = analysis.status === 'safe' ? 'Financially Healthy' : analysis.status === 'warning' ? 'Spending Warning' : 'Critical Overspending';
    $('banner-text').textContent = aiSummary ? aiSummary.slice(0, 120) + '…' : 'See full analysis below.';
    $('banner-badge').textContent = analysis.mlPrediction;

    // Forecast
    renderForecast(analysis.savingsForecast);

    // Dashboard health score
    $('dash-health').textContent = analysis.mlPrediction;

    // AI Summary card
    $('ai-summary-text').textContent = aiSummary || 'AI summary unavailable.';
    const badge = $('analysis-status-badge');
    badge.textContent = analysis.status.charAt(0).toUpperCase() + analysis.status.slice(1);
    badge.className = 'analysis-status-badge badge-' + analysis.status;

    // Metrics
    $('met-ml').textContent = analysis.mlPrediction;
    $('met-ml').style.color = analysis.mlPrediction === 'Safe' ? 'var(--success)' : 'var(--danger)';
    $('met-ml-conf').textContent = (analysis.mlConfidence || 0) + '% confidence';
    $('met-ratio').textContent = pct(analysis.spendingRatio);
    $('met-ratio').style.color = analysis.spendingRatio >= 1 ? 'var(--danger)' : analysis.spendingRatio >= 0.8 ? 'var(--warning)' : 'var(--success)';
    $('met-emi').textContent = (analysis.emiRisk || '—').charAt(0).toUpperCase() + (analysis.emiRisk||'').slice(1);
    $('met-emi-ratio').textContent = pct(analysis.emiRatio) + ' of income';
    $('met-emerg').textContent = fmt(analysis.emergencyFundRequired);
    $('met-emerg-months').textContent = analysis.monthsToEmergencyFund ? analysis.monthsToEmergencyFund + ' months to save' : 'Goal not set';

    // Recommendations
    $('recs-list').innerHTML = (json.data.analysis.budgetRecommendations || []).map(r =>
      `<div class="rec-item"><div class="rec-dot"></div><span>${esc(r)}</span></div>`).join('') || '<p style="color:var(--text-muted);font-size:13px">No recommendations — great job!</p>';

    // Tips
    $('tips-list').innerHTML = (json.data.analysis.financialTips || []).map(t =>
      `<div class="tip-item-full"><span style="flex-shrink:0">${esc(t.slice(0,2))}</span><span>${esc(t.slice(2))}</span></div>`).join('');

    // Tips on dashboard
    renderDashboardTips(json.data.analysis.financialTips);

    $('analysis-loading').classList.add('hidden');
    $('analysis-results').classList.remove('hidden');
    toast('Analysis complete! ✓', 'success');
  } catch (err) {
    $('analysis-loading').classList.add('hidden');
    $('analysis-placeholder').classList.remove('hidden');
    toast(err.message, 'error');
  }
}

function renderDashboardTips(tips) {
  if (!tips || !tips.length) return;
  const icons = ['💰','📊','🏦','📑','🏥','🚨','✂️','📈','💼','⚠️'];
  $('tips-grid').innerHTML = tips.slice(0,6).map((t, i) => `
    <div class="tip-item">
      <span class="tip-icon">${icons[i] || '💡'}</span>
      <span>${esc(t.replace(/^[^\s]+\s/, ''))}</span>
    </div>`).join('');
}

$('btn-run-analysis').addEventListener('click', runAnalysis);
$('btn-quick-analyze').addEventListener('click', () => { showSection('analysis'); runAnalysis(); });

// ── Chat ──────────────────────────────────────────────────────────────────────
function timeStr() {
  return new Date().toLocaleTimeString('en-IN', { hour:'2-digit', minute:'2-digit' });
}

function addBubble(role, text, isTyping = false) {
  const msgs = $('chat-messages');
  const isUser = role === 'user';
  const div = document.createElement('div');
  div.className = `chat-bubble ${isUser ? 'user-bubble' : 'assistant-bubble'}${isTyping ? ' typing-indicator' : ''}`;
  div.id = isTyping ? 'typing-bubble' : '';

  const textContent = isTyping
    ? '<div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>'
    : esc(text).replace(/\n/g, '<br>');

  div.innerHTML = `
    <div class="bubble-avatar">${isUser ? '👤' : '🤖'}</div>
    <div class="bubble-content">
      <div class="bubble-text">${textContent}</div>
      <div class="bubble-time">${timeStr()}</div>
    </div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
  return div;
}

function hideSuggestions() {
  $('chat-suggestions').style.display = 'none';
}

async function sendChat(msg) {
  if (!msg.trim() || state.chatLoading) return;
  hideSuggestions();
  state.chatLoading = true;
  $('chat-send-btn').disabled = true;
  $('chat-input').value = '';
  $('chat-input').style.height = 'auto';

  addBubble('user', msg);
  const typingEl = addBubble('assistant', '', true);

  try {
    const r = await fetch(`${API}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: SESSION_ID, message: msg, language: state.chatLang }),
    });
    const json = await r.json();
    typingEl.remove();
    if (!r.ok) throw new Error(json.message || 'Chat failed');
    addBubble('assistant', json.data.reply);
    $('chat-badge').style.display = 'inline';
  } catch (err) {
    typingEl.remove();
    addBubble('assistant', '⚠️ Sorry, I encountered an error: ' + err.message + '. Please try again.');
  } finally {
    state.chatLoading = false;
    $('chat-send-btn').disabled = false;
  }
}

$('chat-send-btn').addEventListener('click', () => sendChat($('chat-input').value));
$('chat-input').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat($('chat-input').value); }
});
// Auto-resize textarea
$('chat-input').addEventListener('input', function() {
  this.style.height = 'auto';
  this.style.height = Math.min(this.scrollHeight, 120) + 'px';
});

document.querySelectorAll('.suggestion-chip').forEach(chip => {
  chip.addEventListener('click', () => sendChat(chip.dataset.msg));
});

document.querySelectorAll('.lang-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.chatLang = btn.dataset.lang;
  });
});

$('btn-clear-chat').addEventListener('click', async () => {
  try {
    await fetch(`${API}/chat/history`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: SESSION_ID }),
    });
    $('chat-messages').innerHTML = `
      <div class="chat-bubble assistant-bubble">
        <div class="bubble-avatar">🤖</div>
        <div class="bubble-content">
          <div class="bubble-text">Chat cleared! How can I help you? 😊</div>
          <div class="bubble-time">${timeStr()}</div>
        </div>
      </div>`;
    $('chat-suggestions').style.display = 'flex';
    $('chat-badge').style.display = 'none';
    toast('Chat history cleared', 'info');
  } catch { toast('Failed to clear chat', 'error'); }
});

// ── History ───────────────────────────────────────────────────────────────────
async function loadHistory() {
  $('history-empty').classList.add('hidden');
  $('history-list').innerHTML = '';
  $('history-loading').classList.remove('hidden');

  try {
    const r = await fetch(`${API}/history?sessionId=${SESSION_ID}&limit=20`);
    const json = await r.json();
    $('history-loading').classList.add('hidden');

    const reports = json.data?.reports || [];
    if (!reports.length) { $('history-empty').classList.remove('hidden'); return; }

    $('history-list').innerHTML = reports.map(rep => {
      const s = rep.analysis?.status || 'safe';
      const icons = { safe:'🟢', warning:'🟡', critical:'🔴' };
      const colors = { safe:'rgba(16,185,129,0.15)', warning:'rgba(245,158,11,0.15)', critical:'rgba(239,68,68,0.15)' };
      const textColors = { safe:'var(--success)', warning:'var(--warning)', critical:'var(--danger)' };
      const date = new Date(rep.createdAt).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
      return `
        <div class="history-item" onclick="openReport('${rep._id}')">
          <div class="history-item-icon" style="background:${colors[s]}">${icons[s]}</div>
          <div class="history-item-body">
            <div class="history-item-title">${esc(rep.reportLabel || 'Financial Report')}</div>
            <div class="history-item-meta">Income: ${fmt(rep.income)} &nbsp;|&nbsp; Expenses: ${fmt(rep.analysis?.totalExpenses)} &nbsp;|&nbsp; ${date}</div>
          </div>
          <div class="history-item-badge" style="background:${colors[s]};color:${textColors[s]}">${rep.analysis?.mlPrediction || '—'}</div>
        </div>`;
    }).join('');
  } catch (err) {
    $('history-loading').classList.add('hidden');
    toast('Failed to load history', 'error');
  }
}

async function openReport(id) {
  try {
    const r = await fetch(`${API}/history/${encodeURIComponent(id)}?sessionId=${encodeURIComponent(SESSION_ID)}`);
    const { data } = await r.json();
    const a = data.analysis || {};
    const e = data.expenses || {};

    $('modal-title').textContent = data.reportLabel || 'Financial Report';
    $('modal-body').innerHTML = `
      <div class="modal-section">
        <div class="modal-section-title">Income & Savings</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <div>Income: <strong style="color:var(--text)">${fmt(data.income)}</strong></div>
          <div>Expenses: <strong style="color:var(--danger)">${fmt(a.totalExpenses)}</strong></div>
          <div>Savings: <strong style="color:var(--success)">${fmt(a.monthlySavings)}</strong></div>
          <div>Spending Ratio: <strong style="color:var(--text)">${pct(a.spendingRatio)}</strong></div>
        </div>
      </div>
      <div class="modal-section">
        <div class="modal-section-title">Expense Breakdown</div>
        ${Object.entries(EXPENSE_LABELS).filter(([k]) => e[k] > 0)
          .map(([k,l]) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--border)"><span>${l}</span><strong style="color:var(--text)">${fmt(e[k])}</strong></div>`).join('')}
      </div>
      <div class="modal-section">
        <div class="modal-section-title">AI Analysis</div>
        <div style="margin-bottom:6px">Status: <strong style="color:var(--text)">${(a.status||'').toUpperCase()}</strong></div>
        <div style="margin-bottom:6px">ML Prediction: <strong style="color:${a.mlPrediction==='Safe'?'var(--success)':'var(--danger)'}">${esc(a.mlPrediction)}</strong> (${a.mlConfidence}%)</div>
        <div>EMI Risk: <strong style="color:var(--text)">${a.emiRisk||'—'}</strong></div>
      </div>
      ${data.aiSummary ? `<div class="modal-section"><div class="modal-section-title">AI Summary</div><p>${esc(data.aiSummary)}</p></div>` : ''}
    `;
    $('report-modal').classList.remove('hidden');
  } catch { toast('Failed to load report', 'error'); }
}


$('modal-close').addEventListener('click', () => $('report-modal').classList.add('hidden'));
$('report-modal').addEventListener('click', e => { if (e.target === $('report-modal')) $('report-modal').classList.add('hidden'); });
$('btn-refresh-history').addEventListener('click', loadHistory);

// ── Init ──────────────────────────────────────────────────────────────────────
// Expose globals needed by inline onclick="" attributes in index.html
window.showSection = showSection;
window.openReport  = openReport;

(async function init() {
  $('current-year').textContent = new Date().getFullYear();
  $('btn-start-onboarding')?.addEventListener('click', () => showSection('profile'));
  $('btn-use-demo')?.addEventListener('click', activateDemoSession);
  syncAuthButton();

  await loadProfile();
  const params = new URLSearchParams(window.location.search);
  if (!state.hasProfile && params.get('demo') === '1') {
    applyDemoData();
  }
  updatePreview();
})();
// ── Transactions Ledger ──────────────────────────────────────────────────────
let currentTransactions = [];

const txDateEl = $('tx-date');
if (txDateEl) txDateEl.valueAsDate = new Date();

$('btn-toggle-tx-form')?.addEventListener('click', () => {
  $('tx-form-card').classList.toggle('hidden');
});
$('btn-close-tx-form')?.addEventListener('click', () => {
  $('tx-form-card').classList.add('hidden');
});

async function loadTransactions() {
  const tbody = $('tx-table-body');
  if (!tbody) return;
  const search = $('tx-search')?.value.trim() || '';
  const type = $('tx-filter-type')?.value || 'all';
  const category = $('tx-filter-cat')?.value || 'all';

  const params = new URLSearchParams({ sessionId: SESSION_ID });
  if (type !== 'all') params.set('type', type);
  if (category !== 'all') params.set('category', category);
  if (search) params.set('search', search);

  try {
    const r = await fetch(`${API}/transactions?${params.toString()}`);
    const data = await r.json();
    if (!r.ok) throw new Error(data.message || 'Failed to load transactions');
    currentTransactions = data.data || [];
    renderTransactions(currentTransactions, data.summary || { count: 0, totalIncome: 0, totalExpense: 0 });
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="5" class="tx-empty-cell">Could not load transactions.</td></tr>';
  }
}

function renderTransactions(list, summary) {
  $('tx-sum-count').textContent = summary.count ?? list.length;
  $('tx-sum-income').textContent = fmt(summary.totalIncome || 0);
  $('tx-sum-expense').textContent = fmt(summary.totalExpense || 0);

  const tbody = $('tx-table-body');
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="tx-empty-cell">No transactions yet. Click "+ Add Transaction" to log your first entry.</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(tx => {
    const d = new Date(tx.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const sign = tx.type === 'income' ? '+' : '-';
    const catCode = (tx.category || 'others').slice(0, 2);
    return `
      <tr>
        <td>
          <div class="tx-merchant">
            <span class="tx-cat-icon tx-cat-${tx.category || 'others'}">${catCode}</span>
            <div>
              <div class="tx-title-text">${esc(tx.title)}</div>
              <div class="tx-sub-text">${esc(tx.category || 'others')}${tx.note ? ' · ' + esc(tx.note) : ''}</div>
            </div>
          </div>
        </td>
        <td>${d}</td>
        <td><span class="tx-amount ${tx.type}">${sign}${fmt(tx.amount)}</span></td>
        <td><span class="tx-pill ${tx.type}">${tx.type}</span></td>
        <td><button class="tx-del-btn" type="button" onclick="deleteTransaction('${tx._id}')">Delete</button></td>
      </tr>`;
  }).join('');
}

$('tx-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = $('tx-title').value.trim();
  const amount = parseFloat($('tx-amount').value);
  if (!title || !amount || amount <= 0) {
    toast('Enter a valid title and amount.', 'error');
    return;
  }
  const btn = $('btn-save-tx');
  btn.disabled = true;
  try {
    const r = await fetch(`${API}/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: SESSION_ID,
        title,
        amount,
        type: $('tx-type').value,
        category: $('tx-category').value,
        date: $('tx-date').value || new Date().toISOString(),
        note: $('tx-note').value.trim(),
      }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.message || 'Failed to add transaction');
    toast('Transaction saved', 'success');
    $('tx-form').reset();
    if ($('tx-date')) $('tx-date').valueAsDate = new Date();
    $('tx-form-card').classList.add('hidden');
    await loadTransactions();
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
});

async function deleteTransaction(id) {
  try {
    const r = await fetch(`${API}/transactions/${id}?sessionId=${encodeURIComponent(SESSION_ID)}`, { method: 'DELETE' });
    const data = await r.json();
    if (!r.ok) throw new Error(data.message || 'Failed to delete');
    toast('Transaction deleted', 'info');
    await loadTransactions();
  } catch (err) {
    toast(err.message, 'error');
  }
}

$('tx-search')?.addEventListener('input', loadTransactions);
$('tx-filter-type')?.addEventListener('change', loadTransactions);
$('tx-filter-cat')?.addEventListener('change', loadTransactions);

$('btn-export-csv')?.addEventListener('click', () => {
  if (!currentTransactions.length) {
    toast('No transactions to export.', 'info');
    return;
  }
  const rows = [['Date', 'Title', 'Type', 'Category', 'Amount', 'Note']];
  currentTransactions.forEach(tx => {
    const d = new Date(tx.date).toISOString().slice(0, 10);
    rows.push([d, `"${(tx.title || '').replace(/"/g, '""')}"`, tx.type, tx.category, tx.amount, `"${(tx.note || '').replace(/"/g, '""')}"`]);
  });
  const blob = new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'spendsmart-transactions.csv';
  a.click();
  URL.revokeObjectURL(a.href);
});

// ── Budgets & Goals ──────────────────────────────────────────────────────────
async function loadBudgets() {
  const listEl = $('bdg-progress-list');
  if (!listEl) return;
  try {
    const r = await fetch(`${API}/budgets?sessionId=${encodeURIComponent(SESSION_ID)}`);
    const json = await r.json();
    if (!r.ok) throw new Error(json.message || 'Failed to load budgets');
    const d = json.data;

    $('bdg-total-limit').textContent = fmt(d.totalLimit);
    $('bdg-total-spent').textContent = fmt(d.totalSpent);
    $('bdg-total-rem').textContent = fmt(d.totalRemaining);
    $('bdg-month-badge').textContent = d.month || 'This Month';

    (d.categories || []).forEach(c => {
      const inp = document.querySelector(`.bdg-input[data-cat="${c.category}"]`);
      if (inp) inp.value = c.limit || '';
    });

    const activeCats = (d.categories || []).filter(c => c.limit > 0 || c.spent > 0);
    if (!activeCats.length) {
      listEl.innerHTML = '<p style="color:var(--text-muted);font-size:13.5px;">No budget limits or monthly expenses yet. Set limits on the right or add transactions.</p>';
    } else {
      listEl.innerHTML = activeCats.map(c => {
        const w = c.limit > 0 ? Math.min(100, c.percentUsed) : 100;
        const label = c.limit > 0 ? `${fmt(c.spent)} / ${fmt(c.limit)} (${c.percentUsed}%)` : `${fmt(c.spent)} spent (no limit)`;
        return `
          <div class="bdg-item">
            <div class="bdg-row">
              <span class="bdg-cat">${esc(c.category)}</span>
              <span class="bdg-nums">${esc(label)}</span>
            </div>
            <div class="bdg-track"><div class="bdg-fill ${esc(c.status)}" style="width:${w}%"></div></div>
          </div>`;
      }).join('');
    }

    const g = d.savingsGoal || {};
    const goalBody = $('bdg-goal-body');
    if (g.targetAmount > 0) {
      const reqMonthly = Math.ceil(g.targetAmount / Math.max(1, g.targetMonths || 12));
      goalBody.innerHTML = `
        <div class="bdg-item">
          <div class="bdg-row">
            <span class="bdg-cat">${esc(g.description || 'Savings Target')}</span>
            <span class="bdg-nums">${fmt(g.targetAmount)} in ${esc(g.targetMonths || 12)} mo</span>
          </div>
          <div style="font-size:12.5px;color:var(--text-secondary);">Required monthly savings: <strong style="color:var(--pine-dark);">${fmt(reqMonthly)}/month</strong></div>
        </div>`;
    } else {
      goalBody.innerHTML = '<p style="color:var(--text-muted);font-size:13.5px;">No savings goal set yet. Add one in My Profile.</p>';
    }
  } catch (err) {
    listEl.innerHTML = '<p style="color:var(--danger);font-size:13.5px;">Could not load budgets.</p>';
  }
}

$('btn-refresh-budgets')?.addEventListener('click', loadBudgets);

$('budget-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('btn-save-budgets');
  btn.disabled = true;
  const limits = {};
  document.querySelectorAll('.bdg-input').forEach(inp => {
    limits[inp.dataset.cat] = parseFloat(inp.value) || 0;
  });
  try {
    const r = await fetch(`${API}/budgets`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: SESSION_ID, limits }),
    });
    const json = await r.json();
    if (!r.ok) throw new Error(json.message || 'Failed to save budgets');
    toast('Monthly budgets saved', 'success');
    await loadBudgets();
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
});
