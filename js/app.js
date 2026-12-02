import { loadData, saveData } from './storage.js';
import {
  CATEGORIES,
  PAYMENT_LABELS,
  addMonths,
  applyFixedExpenses,
  budgetUsage,
  buildCsv,
  centsFromDigits,
  expensesInMonth,
  formatCurrency,
  formatShortDate,
  getCategory,
  monthKeyOf,
  monthName,
  monthPeriodLabel,
  monthVariation,
  monthYearLabel,
  parseBackup,
  sortByMostRecent,
  suggestCategory,
  sumCents,
  todayISO,
  totalsByCategory,
} from './core.js';

const DEFAULT_CATEGORY = 'outros';

const state = {
  data: null,
  today: todayISO(),
  category: 'todos',
  onlyFixed: false,
  historyMonth: monthKeyOf(todayISO()),
  editingId: null,
};

const byId = (id) => document.getElementById(id);
const form = byId('expense-form');
const budgetForm = byId('budget-form');

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

// Tudo que o usuário digita passa por aqui antes de entrar no HTML.
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

function icon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
}

const findExpense = (id) => state.data.expenses.find((expense) => expense.id === id);

const plural = (count, singular, pluralForm) => `${count} ${count === 1 ? singular : pluralForm}`;

/* ---------- Persistência ---------- */

// Grava primeiro e só depois troca o estado: a tela nunca mostra algo que não foi salvo.
async function commit(data) {
  try {
    await saveData(data);
  } catch {
    showToast('Não foi possível salvar. Tente de novo.');
    return false;
  }
  state.data = data;
  renderHome();
  if (SECTION_OF_VIEW[document.body.dataset.view] === 'historico') renderHistory(document.body.dataset.view);
  return true;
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

  const chips = byId('category-chips');
  chips.hidden = expenses.length === 0;
  chips.innerHTML = options
    .map(({ id, label }) => `<button type="button" class="chip" data-category="${id}" aria-pressed="${id === state.category}">${label}</button>`)
    .join('');
}

function expenseItem(expense) {
  const category = getCategory(expense.category);
  const meta = [category.label, PAYMENT_LABELS[expense.payment], formatShortDate(expense.date, state.today)].join(' · ');
  return `
    <li>
      <button type="button" class="expense" data-edit="${escapeHtml(expense.id)}">
        <span class="expense-icon">${icon(category.id)}</span>
        <span class="expense-info">
          <span class="expense-name">${escapeHtml(expense.description)}</span>
          <span class="expense-meta">${meta}</span>
        </span>
        <span class="expense-amount">${formatCurrency(expense.amountCents)}</span>
      </button>
    </li>`;
}

function renderExpenseList(list, expenses, emptyMessage = 'Nenhum gasto por aqui.') {
  list.innerHTML = expenses.length
    ? sortByMostRecent(expenses).map(expenseItem).join('')
    : `<li class="empty-state">${emptyMessage}</li>`;
}

function renderRecent(expenses) {
  const list = byId('recent-list');
  if (expenses.length === 0) {
    renderExpenseList(list, [], 'Nenhum gasto ainda. Toque no + para começar.');
    return;
  }
  const visible = expenses.filter(
    (expense) =>
      (state.category === 'todos' || expense.category === state.category) && (!state.onlyFixed || expense.fixed),
  );
  renderExpenseList(list, visible);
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

/* ---------- Histórico ---------- */

function renderVariation(currentCents, previousCents, previousMonth) {
  const variation = monthVariation(currentCents, previousCents);
  const element = byId('history-variation');
  const previousName = monthName(previousMonth);
  element.className = 'variation';

  if (variation === null) {
    element.textContent = `Sem gastos em ${previousName} para comparar`;
  } else if (variation === 0) {
    element.textContent = `Igual a ${previousName}`;
  } else {
    const isUp = variation > 0;
    element.classList.add(isUp ? 'variation--up' : 'variation--down');
    element.innerHTML = `${icon(isUp ? 'arrow-up' : 'arrow-down')}
      ${Math.abs(variation)}% ${isUp ? 'a mais' : 'a menos'} que em ${previousName}`;
  }
}

function breakdownItem({ category: id, totalCents, share }) {
  const category = getCategory(id);
  return `
    <li class="breakdown-item">
      <span class="expense-icon">${icon(category.id)}</span>
      <div class="breakdown-info">
        <div class="breakdown-row">
          <span class="breakdown-name">${category.label}</span>
          <span class="expense-amount">${formatCurrency(totalCents)}</span>
        </div>
        <div class="bar-row">
          <div class="bar" aria-hidden="true"><div class="bar-fill" style="width: ${share}%"></div></div>
          <span class="breakdown-share">${share}%</span>
        </div>
      </div>
    </li>`;
}

function renderBreakdown(expenses) {
  const totals = totalsByCategory(expenses);
  byId('category-breakdown').innerHTML = totals.length
    ? totals.map(breakdownItem).join('')
    : '<li class="empty-state">Nenhum gasto neste mês.</li>';
}

function renderHistory(mode) {
  const month = state.historyMonth;
  const previousMonth = addMonths(month, -1);
  const expenses = expensesInMonth(state.data.expenses, month);
  const total = sumCents(expenses);
  const byCategory = mode === 'relatorios';

  byId('history-month').textContent = monthYearLabel(month);
  // Não há gasto no futuro, então não faz sentido avançar além do mês atual.
  byId('next-month').disabled = month >= monthKeyOf(todayISO());
  byId('history-total').textContent = formatCurrency(total);
  renderVariation(total, sumCents(expensesInMonth(state.data.expenses, previousMonth)), previousMonth);

  byId('history-list').hidden = byCategory;
  byId('category-breakdown').hidden = !byCategory;
  if (byCategory) renderBreakdown(expenses);
  else renderExpenseList(byId('history-list'), expenses);
}

function changeHistoryMonth(count) {
  state.historyMonth = addMonths(state.historyMonth, count);
  renderHistory(document.body.dataset.view);
}

/* ---------- Campos com erro e valor em reais ---------- */

function setFieldError(targetForm, name, message) {
  const error = byId(`${name}-error`);
  error.textContent = message;
  error.hidden = !message;
  targetForm.elements[name].setAttribute('aria-invalid', String(Boolean(message)));
}

function maskAmount(input) {
  input.value = formatCurrency(centsFromDigits(input.value));
  input.setSelectionRange(input.value.length, input.value.length); // cursor sempre no fim, como em maquininha
}

/* ---------- Novo gasto / editar gasto ---------- */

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

function resetForm() {
  form.reset();
  form.elements.category.value = DEFAULT_CATEGORY;
  form.elements.amount.value = formatCurrency(0);
  form.elements.date.value = todayISO();
  form.elements.date.max = todayISO(); // o seletor nativo já bloqueia dias futuros
  categoryChosenByHand = false;
  Object.keys(FIELD_ERRORS).forEach((name) => setFieldError(form, name, ''));
}

function fillForm(expense) {
  const fields = form.elements;
  fields.description.value = expense.description;
  fields.category.value = expense.category;
  fields.amount.value = formatCurrency(expense.amountCents);
  fields.date.value = expense.date;
  fields.payment.value = expense.payment;
  fields.fixed.checked = expense.fixed;
  categoryChosenByHand = true; // na edição, a categoria salva vale mais que a sugestão
}

function setFormMode(isEditing) {
  byId('novo-title').textContent = isEditing ? 'Editar gasto' : 'Novo gasto';
  byId('save-expense').textContent = isEditing ? 'Salvar alterações' : 'Salvar gasto';
  byId('delete-expense').hidden = !isEditing;
}

function applySuggestedCategory(description) {
  if (categoryChosenByHand) return;
  form.elements.category.value = suggestCategory(description) ?? DEFAULT_CATEGORY;
}

function handleFormInput({ target }) {
  if (target.name in FIELD_ERRORS) setFieldError(form, target.name, '');
  if (target.name === 'description') applySuggestedCategory(target.value);
  if (target.name === 'amount') maskAmount(target);
  if (target.name === 'category') categoryChosenByHand = true;
}

function readForm() {
  const fields = form.elements;
  return {
    description: fields.description.value.trim(),
    category: fields.category.value,
    amountCents: centsFromDigits(fields.amount.value),
    payment: fields.payment.value,
    date: fields.date.value,
    fixed: fields.fixed.checked,
  };
}

function validate(values) {
  const invalid = [];
  if (!values.description) invalid.push('description');
  if (values.amountCents <= 0) invalid.push('amount');
  // Repete a regra do max porque digitar a data na mão passa por cima do seletor.
  if (!values.date || values.date > todayISO()) invalid.push('date');
  Object.keys(FIELD_ERRORS).forEach((name) => setFieldError(form, name, invalid.includes(name) ? FIELD_ERRORS[name] : ''));
  if (invalid.length) form.elements[invalid[0]].focus();
  return invalid.length === 0;
}

// Na edição, id, data de criação e série do fixo são preservados. Se a data mudou,
// o novo dia passa a ser o vencimento dos próximos meses.
function editedExpense(original, values) {
  const expense = { ...original, ...values };
  if (values.date !== original.date) delete expense.fixedDay;
  return expense;
}

async function handleFormSubmit(event) {
  event.preventDefault();
  const original = state.editingId ? findExpense(state.editingId) : null;
  const values = readForm();
  if (!validate(values)) return;

  const expenses = original
    ? state.data.expenses.map((expense) => (expense.id === original.id ? editedExpense(original, values) : expense))
    : [...state.data.expenses, { id: crypto.randomUUID(), ...values, createdAt: Date.now() }];

  if (await commit({ ...state.data, expenses })) {
    closeForm();
    showToast(original ? 'Alterações salvas' : 'Gasto salvo');
  }
}

async function deleteExpense() {
  const expense = findExpense(state.editingId);
  const confirmed = await confirmAction({
    title: 'Excluir gasto?',
    text: expense.fixed
      ? `"${expense.description}" será excluído e deixará de se repetir nos próximos meses.`
      : `"${expense.description}" será excluído. Essa ação não pode ser desfeita.`,
    confirmLabel: 'Excluir',
  });
  if (!confirmed) return;
  const expenses = state.data.expenses.filter(({ id }) => id !== expense.id);
  if (await commit({ ...state.data, expenses })) {
    closeForm();
    showToast('Gasto excluído');
  }
}

/* ---------- Perfil ---------- */

function renderProfile() {
  budgetForm.elements.budget.value = formatCurrency(state.data.budgetCents);
  setFieldError(budgetForm, 'budget', '');
}

async function handleBudgetSubmit(event) {
  event.preventDefault();
  const budgetCents = centsFromDigits(budgetForm.elements.budget.value);
  if (budgetCents <= 0) {
    setFieldError(budgetForm, 'budget', 'Informe um orçamento maior que zero.');
    budgetForm.elements.budget.focus();
    return;
  }
  if (await commit({ ...state.data, budgetCents })) showToast('Orçamento salvo');
}

function handleBudgetInput({ target }) {
  setFieldError(budgetForm, 'budget', '');
  maskAmount(target);
}

function downloadFile(filename, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // revogar na hora cancela o download em alguns navegadores
}

function exportCsv() {
  const month = monthKeyOf(todayISO());
  const expenses = expensesInMonth(state.data.expenses, month);
  if (expenses.length === 0) {
    showToast('Nenhum gasto neste mês para exportar');
    return;
  }
  downloadFile(`gastos-${month}.csv`, buildCsv(expenses), 'text/csv;charset=utf-8');
}

function exportBackup() {
  downloadFile(`meus-gastos-backup-${todayISO()}.json`, JSON.stringify(state.data, null, 2), 'application/json');
}

async function importBackup(file) {
  const { data, error } = parseBackup(await file.text());
  if (error) {
    showToast(error);
    return;
  }
  const confirmed = await confirmAction({
    title: 'Importar backup?',
    text: `Seus ${plural(state.data.expenses.length, 'gasto atual', 'gastos atuais')} serão substituídos por ${plural(data.expenses.length, 'gasto', 'gastos')} do arquivo.`,
    confirmLabel: 'Substituir',
  });
  if (!confirmed) return;
  // Um backup antigo pode estar meses atrás: os fixos que faltam são gerados já na importação.
  const { data: updated } = applyFixedExpenses(data, todayISO());
  if (await commit(updated)) {
    renderProfile();
    showToast('Backup importado');
  }
}

async function resetData() {
  const confirmed = await confirmAction({
    title: 'Começar do zero?',
    text: 'Todos os gastos deste aparelho serão apagados. O orçamento continua o mesmo. Se quiser guardar algo, exporte um backup antes.',
    confirmLabel: 'Apagar tudo',
  });
  if (!confirmed) return;
  const data = { version: 1, budgetCents: state.data.budgetCents, expenses: [], fixedRunDate: todayISO() };
  if (await commit(data)) {
    state.category = 'todos';
    state.onlyFixed = false;
    renderHome();
    location.hash = 'inicio';
    showToast('Pronto: o app está vazio');
  }
}

/* ---------- Navegação ---------- */

// As telas vivem no hash da URL (#novo, #perfil...): assim o botão voltar do celular funciona.
// Lançamentos e Relatórios são dois modos da mesma seção; Novo e Editar dividem o formulário.
const SECTION_OF_VIEW = {
  inicio: 'inicio',
  lancamentos: 'historico',
  relatorios: 'historico',
  perfil: 'perfil',
  novo: 'novo',
  editar: 'novo',
};
let formOpenedInApp = false;

function showView(view) {
  const sectionName = SECTION_OF_VIEW[view];
  document.body.dataset.view = view;
  document.querySelectorAll('.view').forEach((section) => {
    section.hidden = section.dataset.view !== sectionName;
  });
  // Marca tanto o item do menu quanto o botão do segmentado que levam a esta tela.
  document.querySelectorAll('[data-nav]').forEach((button) => {
    if (button.dataset.nav === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  if (sectionName === 'historico') renderHistory(view);
  if (sectionName === 'perfil') renderProfile();
  window.scrollTo(0, 0);
  if (sectionName === 'novo') form.elements.description.focus();
}

function route() {
  const view = location.hash.slice(1);
  // Sem um gasto escolhido (ex.: recarregou a página em #editar) não há o que editar.
  const isValid = view in SECTION_OF_VIEW && (view !== 'editar' || state.editingId);
  showView(isValid ? view : 'inicio');
}

function openForm(expense = null) {
  resetForm();
  state.editingId = expense?.id ?? null;
  setFormMode(Boolean(expense));
  if (expense) fillForm(expense);
  formOpenedInApp = true;
  location.hash = expense ? 'editar' : 'novo';
}

// Volta no histórico quando o formulário foi aberto pelo app; se a pessoa chegou direto
// em #novo, voltar a levaria para fora do app, então troca a URL sem criar entrada.
function closeForm() {
  if (formOpenedInApp) history.back();
  else location.replace('#inicio');
  formOpenedInApp = false;
  state.editingId = null;
}

/* ---------- Avisos, confirmação e eventos ---------- */

let toastTimer;
function showToast(message) {
  const toast = byId('toast');
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3200);
}

const confirmDialog = byId('confirm-dialog');

// Resolve true só se a pessoa tocar no botão de confirmar; Cancelar e Esc dão false.
function confirmAction({ title, text, confirmLabel }) {
  byId('confirm-title').textContent = title;
  byId('confirm-text').textContent = text;
  byId('confirm-button').textContent = confirmLabel;
  confirmDialog.returnValue = '';
  confirmDialog.showModal();
  return new Promise((resolve) => {
    confirmDialog.addEventListener('close', () => resolve(confirmDialog.returnValue === 'confirm'), { once: true });
  });
}

const ACTIONS = {
  'toggle-fixed': () => {
    state.onlyFixed = !state.onlyFixed;
    renderHome();
  },
  'previous-month': () => changeHistoryMonth(-1),
  'next-month': () => changeHistoryMonth(1),
  'open-form': () => openForm(),
  'close-form': closeForm,
  'delete-expense': deleteExpense,
  'export-csv': exportCsv,
  'export-backup': exportBackup,
  'import-backup': () => byId('backup-file').click(),
  'reset-data': resetData,
  notifications: () => showToast('Nenhuma notificação por enquanto'),
  soon: () => showToast('Em breve'),
};

// Um único ouvinte de clique para a página toda: os elementos dizem o que fazem via data-*.
function handleClick(event) {
  const target = event.target.closest('[data-nav], [data-category], [data-edit], [data-action]');
  if (!target) return;
  if (target.dataset.nav) {
    location.hash = target.dataset.nav;
  } else if (target.dataset.category) {
    state.category = target.dataset.category;
    renderHome();
  } else if (target.dataset.edit) {
    openForm(findExpense(target.dataset.edit));
  } else {
    ACTIONS[target.dataset.action]();
  }
}

function handleKeydown(event) {
  // Com o diálogo aberto, o Esc é dele: fecha só a confirmação, não o formulário.
  if (event.key === 'Escape' && !confirmDialog.open && SECTION_OF_VIEW[document.body.dataset.view] === 'novo') {
    closeForm();
  }
}

async function handleBackupFile({ target }) {
  const [file] = target.files;
  target.value = ''; // permite escolher o mesmo arquivo de novo
  if (file) await importBackup(file);
}

// Caminho relativo: o escopo do service worker acompanha a pasta onde o app está publicado.
function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => showToast('Modo offline indisponível neste navegador'));
  }
}

async function init() {
  const loaded = await loadData(state.today);
  const { data, created } = applyFixedExpenses(loaded, state.today);
  state.data = data;
  if (data.fixedRunDate !== loaded.fixedRunDate) await saveData(data);

  renderCategoryGrid();
  resetForm();
  renderHome();
  route();
  if (created) showToast(plural(created, 'gasto fixo lançado', 'gastos fixos lançados'));

  document.addEventListener('click', handleClick);
  document.addEventListener('keydown', handleKeydown);
  window.addEventListener('hashchange', route);
  form.addEventListener('input', handleFormInput);
  form.addEventListener('submit', handleFormSubmit);
  budgetForm.addEventListener('input', handleBudgetInput);
  budgetForm.addEventListener('submit', handleBudgetSubmit);
  byId('backup-file').addEventListener('change', handleBackupFile);
  registerServiceWorker();
}

init();
