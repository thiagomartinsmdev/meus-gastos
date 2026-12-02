import { monthKeyOf } from './core.js';

// Dados fictícios mostrados só na primeira abertura, para o app não começar vazio.
const SAMPLE_EXPENSES = [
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

// Os exemplos caem no mês atual; dias que ainda não chegaram são trazidos para hoje,
// para não aparecer gasto com data no futuro.
export function createSampleData(today) {
  const month = monthKeyOf(today);
  const todayDay = Number(today.slice(8, 10));
  const expenses = SAMPLE_EXPENSES.map(({ day, ...expense }, index) => ({
    id: crypto.randomUUID(),
    ...expense,
    date: `${month}-${String(Math.min(day, todayDay)).padStart(2, '0')}`,
    createdAt: index,
  }));
  return { version: 1, budgetCents: 350000, expenses };
}
