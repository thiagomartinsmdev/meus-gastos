import { loadData } from './storage.js';
import {
  CATEGORIES,
  PAYMENT_LABELS,
  budgetUsage,
  expensesInMonth,
  formatCurrency,
  formatShortDate,
  getCategory,
  monthKeyOf,
  monthName,
  monthPeriodLabel,
  sortByMostRecent,
  sumCents,
  todayISO,
} from './core.js';

const state = {
  data: null,
  today: todayISO(),
  category: 'todos',
  onlyFixed: false,
};

const byId = (id) => document.getElementById(id);

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

// Tudo que o usuário digita passa por aqui antes de entrar no HTML.
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

function icon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
}

function renderSummary(month, expenses) {
  const spent = sumCents(expenses);
  const { percent, availableCents } = budgetUsage(spent, state.data.budgetCents);

  byId('home-period').textContent = monthPeriodLabel(month);
  byId('spent-label').textContent = `Gasto em ${monthName(month)}`;
  byId('spent-value').textContent = formatCurrency(spent);
  byId('budget-value').textContent = formatCurrency(state.data.budgetCents);
  byId('available-label').textContent = availableCents < 0 ? 'Acima do orçamento' : 'Disponível';
  byId('available-value').textContent = formatCurrency(Math.abs(availableCents));

  const progress = byId('budget-progress');
  progress.setAttribute('aria-valuenow', Math.min(percent, 100));
  progress.setAttribute('aria-valuetext', `${percent}% do orçamento usado`);
  byId('budget-progress-fill').style.width = `${Math.min(percent, 100)}%`;
}

// Só mostra chips das categorias que têm gasto no mês, para a fileira não ficar longa à toa.
function renderChips(expenses) {
  const used = new Set(expenses.map((expense) => expense.category));
  const options = [{ id: 'todos', label: 'Todos' }, ...CATEGORIES.filter(({ id }) => used.has(id))];
  if (!options.some(({ id }) => id === state.category)) state.category = 'todos';

  byId('category-chips').innerHTML = options
    .map(({ id, label }) => `<button type="button" class="chip" data-category="${id}" aria-pressed="${id === state.category}">${label}</button>`)
    .join('');
}

function expenseItem(expense) {
  const category = getCategory(expense.category);
  const meta = [category.label, PAYMENT_LABELS[expense.payment], formatShortDate(expense.date, state.today)].join(' · ');
  return `
    <li class="expense">
      <span class="expense-icon">${icon(category.id)}</span>
      <div class="expense-info">
        <p class="expense-name">${escapeHtml(expense.description)}</p>
        <p class="expense-meta">${meta}</p>
      </div>
      <span class="expense-amount">${formatCurrency(expense.amountCents)}</span>
    </li>`;
}

function renderRecent(expenses) {
  const visible = expenses.filter(
    (expense) =>
      (state.category === 'todos' || expense.category === state.category) && (!state.onlyFixed || expense.fixed),
  );
  byId('recent-list').innerHTML = visible.length
    ? sortByMostRecent(visible).map(expenseItem).join('')
    : '<li class="empty-state">Nenhum gasto por aqui.</li>';
}

function renderHome() {
  const month = monthKeyOf(state.today);
  const expenses = expensesInMonth(state.data.expenses, month);
  renderSummary(month, expenses);
  renderChips(expenses);
  renderRecent(expenses);
  byId('shortcut-fixed').setAttribute('aria-pressed', state.onlyFixed);
}

function showView(view) {
  document.querySelectorAll('.view').forEach((section) => {
    section.hidden = section.dataset.view !== view;
  });
  document.querySelectorAll('.nav-item').forEach((button) => {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  window.scrollTo(0, 0);
}

let toastTimer;
function showToast(message) {
  const toast = byId('toast');
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2400);
}

const ACTIONS = {
  'toggle-fixed': () => {
    state.onlyFixed = !state.onlyFixed;
    renderHome();
  },
  notifications: () => showToast('Nenhuma notificação por enquanto'),
  soon: () => showToast('Em breve'),
};

// Um único ouvinte de clique para a página toda: os elementos dizem o que fazem via data-*.
function handleClick(event) {
  const target = event.target.closest('[data-view], [data-category], [data-action]');
  if (!target) return;
  if (target.dataset.view) {
    showView(target.dataset.view);
  } else if (target.dataset.category) {
    state.category = target.dataset.category;
    renderHome();
  } else {
    ACTIONS[target.dataset.action]();
  }
}

async function init() {
  state.data = await loadData(state.today);
  renderHome();
  document.addEventListener('click', handleClick);
}

init();
