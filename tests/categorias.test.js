import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggestCategory, totalsByCategory } from '../js/core.js';

const expense = (category, amountCents) => ({ category, amountCents });

test('soma por categoria, da maior para a menor, com percentual do mês', () => {
  const totals = totalsByCategory([
    expense('comida', 1000),
    expense('casa', 6000),
    expense('comida', 3000),
  ]);
  assert.deepEqual(totals, [
    { category: 'casa', totalCents: 6000, share: 60 },
    { category: 'comida', totalCents: 4000, share: 40 },
  ]);
});

test('mês sem gastos não tem categorias', () => {
  assert.deepEqual(totalsByCategory([]), []);
});

test('sugere a categoria pelo nome, sem ligar para acento ou maiúscula', () => {
  assert.equal(suggestCategory('Uber pro trabalho'), 'transporte');
  assert.equal(suggestCategory('FARMÁCIA'), 'saude');
  assert.equal(suggestCategory('conta de gás'), 'contas');
  assert.equal(suggestCategory('algo sem pista'), null);
});
