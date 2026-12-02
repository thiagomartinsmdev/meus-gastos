// Regras de negócio puras: sem DOM e sem storage, para rodarem tanto no navegador
// quanto nos testes com `node --test`.

export const TIME_ZONE = 'America/Sao_Paulo';

// O id da categoria também é o id do ícone no sprite SVG do index.html.
export const CATEGORIES = [
  { id: 'comida', label: 'Comida' },
  { id: 'mercado', label: 'Mercado' },
  { id: 'transporte', label: 'Transporte' },
  { id: 'casa', label: 'Casa' },
  { id: 'contas', label: 'Contas' },
  { id: 'lazer', label: 'Lazer' },
  { id: 'viagem', label: 'Viagem' },
  { id: 'saude', label: 'Saúde' },
  { id: 'compras', label: 'Compras' },
  { id: 'outros', label: 'Outros' },
];

export const PAYMENT_LABELS = { pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro' };

const currencyFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

// Valores circulam sempre em centavos inteiros; só viram reais na hora de exibir.
export function formatCurrency(cents) {
  return currencyFormatter.format(cents / 100);
}

export function getCategory(id) {
  return CATEGORIES.find((category) => category.id === id) ?? CATEGORIES.at(-1);
}

// Datas são guardadas como texto 'AAAA-MM-DD'. O "hoje" é calculado no fuso de
// São Paulo para não virar o dia errado se o aparelho estiver em outro fuso.
export function todayISO(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function monthKeyOf(isoDate) {
  return isoDate.slice(0, 7);
}

// As contas de calendário usam UTC só como "relógio neutro": a data já está no
// fuso certo, então nenhum deslocamento de horário pode mudar o dia.
function toUTCDate(isoDate) {
  const [year, month, day = 1] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function addDays(isoDate, days) {
  const date = toUTCDate(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const monthNameFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' });
const shortMonthFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' });

export function monthName(monthKey) {
  return monthNameFormatter.format(toUTCDate(monthKey));
}

export function daysInMonth(monthKey) {
  const date = toUTCDate(monthKey);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
}

export function monthPeriodLabel(monthKey) {
  return `1 a ${daysInMonth(monthKey)} de ${monthName(monthKey)}`;
}

export function formatShortDate(isoDate, today) {
  if (isoDate === today) return 'Hoje';
  if (isoDate === addDays(today, -1)) return 'Ontem';
  const date = toUTCDate(isoDate);
  const month = shortMonthFormatter.format(date).replace('.', '');
  return `${date.getUTCDate()} ${month}`;
}

export function expensesInMonth(expenses, monthKey) {
  return expenses.filter((expense) => monthKeyOf(expense.date) === monthKey);
}

export function sumCents(expenses) {
  return expenses.reduce((total, expense) => total + expense.amountCents, 0);
}

export function sortByMostRecent(expenses) {
  return [...expenses].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

export function budgetUsage(spentCents, budgetCents) {
  const ratio = budgetCents > 0 ? spentCents / budgetCents : Number(spentCents > 0);
  return { percent: Math.round(ratio * 100), availableCents: budgetCents - spentCents };
}
