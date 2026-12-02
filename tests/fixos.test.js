import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyFixedExpenses } from '../js/core.js';

function fixed(date, extra = {}) {
  return { id: `f-${date}`, description: 'Aluguel', category: 'casa', amountCents: 120000, payment: 'pix', date, fixed: true, createdAt: 0, ...extra };
}

// Ids previsíveis deixam as comparações estáveis.
function run(data, today) {
  let next = 0;
  return applyFixedExpenses(data, today, { createId: () => `novo-${++next}`, now: 1 });
}

const datesOf = ({ data }) => data.expenses.map((e) => e.date);

test('não gera antes do dia do vencimento (nada com data futura)', () => {
  const result = run({ expenses: [fixed('2026-12-10')], fixedRunDate: '2027-01-05' }, '2027-01-09');
  assert.equal(result.created, 0);
  assert.equal(result.data.fixedRunDate, '2027-01-09');
});

test('gera no dia do vencimento, com o mesmo dia do mês', () => {
  const result = run({ expenses: [fixed('2026-12-10')], fixedRunDate: '2027-01-09' }, '2027-01-10');
  assert.equal(result.created, 1);
  const copy = result.data.expenses[1];
  assert.equal(copy.date, '2027-01-10');
  assert.equal(copy.seriesId, 'f-2026-12-10');
  assert.equal(copy.fixed, true);
});

test('abrir de novo no mesmo dia não duplica', () => {
  const first = run({ expenses: [fixed('2026-12-10')], fixedRunDate: '2027-01-09' }, '2027-01-10');
  const second = run(first.data, '2027-01-10');
  assert.equal(second.created, 0);
  assert.equal(second.data.expenses.length, 2);
});

test('cópia apagada não volta, e a série termina', () => {
  const first = run({ expenses: [fixed('2026-12-10')], fixedRunDate: '2027-01-09' }, '2027-01-10');
  const withoutCopy = { ...first.data, expenses: first.data.expenses.filter((e) => e.date !== '2027-01-10') };
  assert.equal(run(withoutCopy, '2027-01-20').created, 0);
  assert.equal(run(withoutCopy, '2027-02-15').created, 0);
});

test('dia 31 usa o último dia de fevereiro e volta ao 31 em março', () => {
  const start = { expenses: [fixed('2027-01-31')], fixedRunDate: '2027-01-31' };
  const february = run(start, '2027-02-28');
  assert.deepEqual(datesOf(february), ['2027-01-31', '2027-02-28']);
  const march = run(february.data, '2027-03-31');
  assert.deepEqual(datesOf(march), ['2027-01-31', '2027-02-28', '2027-03-31']);
});

test('em ano bissexto, o dia 30 vira 29 de fevereiro', () => {
  const result = run({ expenses: [fixed('2028-01-30')], fixedRunDate: '2028-01-30' }, '2028-02-29');
  assert.deepEqual(datesOf(result), ['2028-01-30', '2028-02-29']);
});

test('meses sem abrir o app são recuperados em sequência, só até hoje', () => {
  const result = run({ expenses: [fixed('2026-10-05')], fixedRunDate: '2026-10-05' }, '2027-01-04');
  assert.deepEqual(datesOf(result), ['2026-10-05', '2026-11-05', '2026-12-05']); // 05/01 ainda não chegou
});

test('gasto que não é fixo não se repete', () => {
  const result = run({ expenses: [fixed('2026-12-10', { fixed: false })], fixedRunDate: '2026-12-10' }, '2027-01-10');
  assert.equal(result.created, 0);
});

test('sem controle salvo, começa a contar de hoje', () => {
  const result = run({ expenses: [fixed('2026-12-01')] }, '2027-01-01');
  assert.equal(result.created, 0);
  assert.equal(result.data.fixedRunDate, '2027-01-01');
});
