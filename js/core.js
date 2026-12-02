// Regras de negócio puras: sem DOM e sem storage, para rodarem tanto no navegador
// quanto nos testes com `node --test`.

export const TIME_ZONE = 'America/Sao_Paulo';

// O id da categoria também é o id do ícone no sprite SVG do index.html.
// As palavras-chave (sem acento, minúsculas) alimentam a sugestão pelo nome do gasto;
// o "começo de palavra" basta, então "farmac" já cobre "farmácia".
export const CATEGORIES = [
  { id: 'comida', label: 'Comida', keywords: ['ifood', 'restaurante', 'almoco', 'jantar', 'lanche', 'padaria', 'pizza', 'cafe', 'hamburg', 'sorvete', 'acai', 'delivery'] },
  { id: 'mercado', label: 'Mercado', keywords: ['mercado', 'supermercado', 'feira', 'atacad', 'hortifruti', 'acougue', 'sacolao'] },
  { id: 'transporte', label: 'Transporte', keywords: ['uber', '99', 'taxi', 'onibus', 'metro', 'trem', 'gasolina', 'combustivel', 'posto', 'estacionamento', 'pedagio', 'bilhete'] },
  { id: 'casa', label: 'Casa', keywords: ['aluguel', 'condominio', 'iptu', 'moveis', 'reforma', 'faxina', 'limpeza'] },
  { id: 'contas', label: 'Contas', keywords: ['luz', 'energia', 'agua', 'internet', 'telefone', 'celular', 'gas', 'streaming', 'netflix', 'spotify', 'assinatura', 'fatura', 'boleto'] },
  { id: 'lazer', label: 'Lazer', keywords: ['cinema', 'show', 'teatro', 'ingresso', 'festa', 'jogo', 'game', 'balada'] },
  { id: 'viagem', label: 'Viagem', keywords: ['viagem', 'hotel', 'pousada', 'hospedagem', 'airbnb', 'passagem', 'voo', 'aereo'] },
  { id: 'saude', label: 'Saúde', keywords: ['farmac', 'remedio', 'medic', 'consulta', 'dentista', 'exame', 'hospital', 'terapia', 'academia', 'plano de saude'] },
  { id: 'compras', label: 'Compras', keywords: ['roupa', 'camis', 'calca', 'sapato', 'tenis', 'presente', 'loja', 'shopping', 'livro', 'eletronico'] },
  { id: 'outros', label: 'Outros', keywords: [] },
];

export const PAYMENT_LABELS = { pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro' };

const currencyFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

// Valores circulam sempre em centavos inteiros; só viram reais na hora de exibir.
export function formatCurrency(cents) {
  return currencyFormatter.format(cents / 100);
}

// "R$ 12,3" (apagou um dígito) vira 123 centavos: a máscara trata o campo como uma fila
// de dígitos, como nas maquininhas. O limite de 11 dígitos evita números absurdos.
export function centsFromDigits(text) {
  return Number(String(text).replace(/\D/g, '').slice(0, 11));
}

function normalizeText(text) {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ');
}

export function suggestCategory(description) {
  const text = ` ${normalizeText(description)}`;
  const match = CATEGORIES.find(({ keywords }) => keywords.some((keyword) => text.includes(` ${keyword}`)));
  return match?.id ?? null;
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

export function addMonths(monthKey, count) {
  const date = toUTCDate(monthKey);
  date.setUTCMonth(date.getUTCMonth() + count);
  return date.toISOString().slice(0, 7);
}

export function addDays(isoDate, days) {
  const date = toUTCDate(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const monthNameFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' });
const monthYearFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const shortMonthFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' });

export function monthName(monthKey) {
  return monthNameFormatter.format(toUTCDate(monthKey));
}

export function monthYearLabel(monthKey) {
  const label = monthYearFormatter.format(toUTCDate(monthKey));
  return label.charAt(0).toUpperCase() + label.slice(1);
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

// Soma por categoria, da maior para a menor; `share` é o percentual do total do mês.
export function totalsByCategory(expenses) {
  const monthTotal = sumCents(expenses);
  const totals = new Map();
  for (const { category, amountCents } of expenses) {
    totals.set(category, (totals.get(category) ?? 0) + amountCents);
  }
  return [...totals]
    .map(([category, totalCents]) => ({
      category,
      totalCents,
      share: monthTotal > 0 ? Math.round((totalCents / monthTotal) * 100) : 0,
    }))
    .sort((a, b) => b.totalCents - a.totalCents);
}

// Sem gasto no mês anterior não existe base de comparação: devolve null em vez de "infinito %".
export function monthVariation(currentCents, previousCents) {
  if (previousCents === 0) return null;
  return Math.round(((currentCents - previousCents) / previousCents) * 100);
}

export function sortByMostRecent(expenses) {
  return [...expenses].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

export function budgetUsage(spentCents, budgetCents) {
  const ratio = budgetCents > 0 ? spentCents / budgetCents : Number(spentCents > 0);
  return { percent: Math.round(ratio * 100), availableCents: budgetCents - spentCents };
}
