import { addMonths, monthKeyOf } from './core.js';

// Dados fictícios mostrados só na primeira abertura, para o app não começar vazio.
// O mês anterior existe para o histórico ter com o que comparar.
const PREVIOUS_MONTH_EXPENSES = [
  { day: 1, description: 'Aluguel', category: 'casa', amountCents: 120000, payment: 'pix', fixed: true },
  { day: 1, description: 'Internet', category: 'contas', amountCents: 9990, payment: 'cartao', fixed: true },
  { day: 5, description: 'Supermercado', category: 'mercado', amountCents: 41230, payment: 'cartao', fixed: false },
  { day: 8, description: 'Gasolina', category: 'transporte', amountCents: 22000, payment: 'cartao', fixed: false },
  { day: 10, description: 'Streaming', category: 'contas', amountCents: 3990, payment: 'cartao', fixed: true },
  { day: 14, description: 'Jantar com amigos', category: 'comida', amountCents: 15600, payment: 'pix', fixed: false },
  { day: 20, description: 'Show', category: 'lazer', amountCents: 18000, payment: 'cartao', fixed: false },
  { day: 23, description: 'Consulta', category: 'saude', amountCents: 25000, payment: 'pix', fixed: false },
  { day: 27, description: 'Presente', category: 'compras', amountCents: 12990, payment: 'cartao', fixed: false },
];

const CURRENT_MONTH_EXPENSES = [
  { day: 1, description: 'Aluguel', category: 'casa', amountCents: 120000, payment: 'pix', fixed: true },
  { day: 1, description: 'Internet', category: 'contas', amountCents: 9990, payment: 'cartao', fixed: true },
  { day: 3, description: 'Mercado do bairro', category: 'mercado', amountCents: 28745, payment: 'cartao', fixed: false },
  { day: 4, description: 'Uber', category: 'transporte', amountCents: 2380, payment: 'pix', fixed: false },
  { day: 5, description: 'Almoço', category: 'comida', amountCents: 3850, payment: 'cartao', fixed: false },
  { day: 6, description: 'Farmácia', category: 'saude', amountCents: 5420, payment: 'dinheiro', fixed: false },
  { day: 8, description: 'Cinema', category: 'lazer', amountCents: 6400, payment: 'cartao', fixed: false },
  { day: 9, description: 'Padaria', category: 'comida', amountCents: 1875, payment: 'dinheiro', fixed: false },
  { day: 10, description: 'Streaming', category: 'contas', amountCents: 3990, payment: 'cartao', fixed: true },
  { day: 12, description: 'Camiseta', category: 'compras', amountCents: 7990, payment: 'cartao', fixed: false },
];

function toExpense(month, lastDay) {
  return ({ day, ...expense }, index) => ({
    id: crypto.randomUUID(),
    ...expense,
    ...(expense.fixed && { fixedDay: day }), // dia real do vencimento, mesmo se a data foi trazida para hoje
    date: `${month}-${String(Math.min(day, lastDay)).padStart(2, '0')}`,
    createdAt: index,
  });
}

// No mês atual, dias que ainda não chegaram são trazidos para hoje,
// para não aparecer gasto com data no futuro.
export function createSampleData(today) {
  const month = monthKeyOf(today);
  const expenses = [
    ...PREVIOUS_MONTH_EXPENSES.map(toExpense(addMonths(month, -1), 28)),
    ...CURRENT_MONTH_EXPENSES.map(toExpense(month, Number(today.slice(8, 10)))),
  ];
  // fixedRunDate = hoje: os fixos de exemplo deste mês já existem, não precisam ser gerados.
  return { version: 1, budgetCents: 350000, expenses, fixedRunDate: today };
}
