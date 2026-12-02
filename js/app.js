import { loadData, saveData } from './storage.js';
import {
  CATEGORIES,
  PAYMENT_LABELS,
  budgetUsage,
  centsFromDigits,
  expensesInMonth,
  formatCurrency,
  formatShortDate,
  getCategory,
  monthKeyOf,
  monthName,
  monthPeriodLabel,
  sortByMostRecent,
  suggestCategory,
  sumCents,
  todayISO,
} from './core.js';

const DEFAULT_CATEGORY = 'outros';

const state = {
  data: null,
  today: todayISO(),
  category: 'todos',
  onlyFixed: false,
};

const byId = (id) => document.getElementById(id);
const form = byId('expense-form');

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

// Tudo que o usuário digita passa por aqui antes de entrar no HTML.
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

function icon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
}

/* ---------- Início ---------- */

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
  state.today = todayISO(); // o app pode ficar aberto de um dia para o outro
  const month = monthKeyOf(state.today);
  const expenses = expensesInMonth(state.data.expenses, month);
  renderSummary(month, expenses);
  renderChips(expenses);
  renderRecent(expenses);
  byId('shortcut-fixed').setAttribute('aria-pressed', state.onlyFixed);
}

/* ---------- Novo gasto ---------- */

const FIELD_ERRORS = {
  description: 'Diga o que foi o gasto.',
  amount: 'Informe um valor maior que zero.',
  date: 'Escolha uma data até hoje.',
};

// Enquanto a pessoa não escolhe uma categoria na mão, a sugestão pelo nome manda.
let categoryChosenByHand = false;

function renderCategoryGrid() {
  byId('category-grid').innerHTML = CATEGORIES.map(
    ({ id, label }) => `
      <label class="category-option">
        <input type="radio" name="category" value="${id}" class="hidden-input">
        <span class="category-bubble">${icon(id)}</span>${label}
      </label>`,
  ).join('');
}

function setFieldError(name, message) {
  const error = byId(`${name}-error`);
  error.textContent = message;
  error.hidden = !message;
  form.elements[name].setAttribute('aria-invalid', String(Boolean(message)));
}

function resetForm() {
  form.reset();
  form.elements.category.value = DEFAULT_CATEGORY;
  form.elements.amount.value = formatCurrency(0);
  form.elements.date.value = todayISO();
  form.elements.date.max = todayISO(); // o seletor nativo já bloqueia dias futuros
  categoryChosenByHand = false;
  Object.keys(FIELD_ERRORS).forEach((name) => setFieldError(name, ''));
}

function applySuggestedCategory(description) {
  if (categoryChosenByHand) return;
  form.elements.category.value = suggestCategory(description) ?? DEFAULT_CATEGORY;
}

function maskAmount(input) {
  input.value = formatCurrency(centsFromDigits(input.value));
  input.setSelectionRange(input.value.length, input.value.length); // cursor sempre no fim, como em maquininha
}

function handleFormInput({ target }) {
  if (target.name in FIELD_ERRORS) setFieldError(target.name, '');
  if (target.name === 'description') applySuggestedCategory(target.value);
  if (target.name === 'amount') maskAmount(target);
  if (target.name === 'category') categoryChosenByHand = true;
}

function readForm() {
  const fields = form.elements;
  return {
    id: crypto.randomUUID(),
    description: fields.description.value.trim(),
    category: fields.category.value,
    amountCents: centsFromDigits(fields.amount.value),
    payment: fields.payment.value,
    date: fields.date.value,
    fixed: fields.fixed.checked,
    createdAt: Date.now(),
  };
}

function validate(expense) {
  const invalid = [];
  if (!expense.description) invalid.push('description');
  if (expense.amountCents <= 0) invalid.push('amount');
  // A validação repete a regra do max porque digitar a data na mão passa por cima do seletor.
  if (!expense.date || expense.date > todayISO()) invalid.push('date');
  Object.keys(FIELD_ERRORS).forEach((name) => setFieldError(name, invalid.includes(name) ? FIELD_ERRORS[name] : ''));
  if (invalid.length) form.elements[invalid[0]].focus();
  return invalid.length === 0;
}

async function handleFormSubmit(event) {
  event.preventDefault();
  const expense = readForm();
  if (!validate(expense)) return;

  // Só troca o estado depois que o storage confirmar, para a tela nunca mostrar algo que não foi salvo.
  const data = { ...state.data, expenses: [...state.data.expenses, expense] };
  try {
    await saveData(data);
  } catch {
    showToast('Não foi possível salvar. Tente de novo.');
    return;
  }
  state.data = data;
  renderHome();
  closeForm();
  showToast('Gasto salvo');
}

/* ---------- Navegação ---------- */

// As telas vivem no hash da URL (#novo, #perfil...): assim o botão voltar do celular funciona.
const VIEWS = [...document.querySelectorAll('.view')].map((section) => section.dataset.view);
let formOpenedInApp = false;

function showView(view) {
  document.body.dataset.view = view;
  document.querySelectorAll('.view').forEach((section) => {
    section.hidden = section.dataset.view !== view;
  });
  document.querySelectorAll('.nav-item').forEach((button) => {
    if (button.dataset.nav === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  window.scrollTo(0, 0);
  if (view === 'novo') form.elements.description.focus();
}

function route() {
  const view = location.hash.slice(1);
  showView(VIEWS.includes(view) ? view : 'inicio');
}

function openForm() {
  resetForm();
  formOpenedInApp = true;
  location.hash = 'novo';
}

// Volta no histórico quando o formulário foi aberto pelo app; se a pessoa chegou direto
// em #novo, voltar a levaria para fora do app, então troca a URL sem criar entrada.
function closeForm() {
  if (formOpenedInApp) history.back();
  else location.replace('#inicio');
  formOpenedInApp = false;
}

/* ---------- Avisos e eventos ---------- */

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
  'open-form': openForm,
  'close-form': closeForm,
  notifications: () => showToast('Nenhuma notificação por enquanto'),
  soon: () => showToast('Em breve'),
};

// Um único ouvinte de clique para a página toda: os elementos dizem o que fazem via data-*.
function handleClick(event) {
  const target = event.target.closest('[data-nav], [data-category], [data-action]');
  if (!target) return;
  if (target.dataset.nav) {
    location.hash = target.dataset.nav;
  } else if (target.dataset.category) {
    state.category = target.dataset.category;
    renderHome();
  } else {
    ACTIONS[target.dataset.action]();
  }
}

function handleKeydown(event) {
  if (event.key === 'Escape' && document.body.dataset.view === 'novo') closeForm();
}

async function init() {
  state.data = await loadData(state.today);
  renderCategoryGrid();
  resetForm();
  renderHome();
  route();
  document.addEventListener('click', handleClick);
  document.addEventListener('keydown', handleKeydown);
  window.addEventListener('hashchange', route);
  form.addEventListener('input', handleFormInput);
  form.addEventListener('submit', handleFormSubmit);
}

init();
