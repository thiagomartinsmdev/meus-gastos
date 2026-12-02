import { test } from 'node:test';
import assert from 'node:assert/strict';
import { centsFromDigits, centsToDecimal, formatCurrency } from '../js/core.js';

// O Intl separa "R$" do número com espaço não separável (U+00A0); normalizamos para comparar.
const plain = (text) => text.replace(/ /g, ' ');

test('formata centavos como moeda brasileira', () => {
  assert.equal(plain(formatCurrency(0)), 'R$ 0,00');
  assert.equal(plain(formatCurrency(5)), 'R$ 0,05');
  assert.equal(plain(formatCurrency(123456)), 'R$ 1.234,56');
  assert.equal(plain(formatCurrency(100000000)), 'R$ 1.000.000,00');
});

test('a máscara lê só os dígitos digitados', () => {
  assert.equal(centsFromDigits('R$ 23,80'), 2380);
  assert.equal(centsFromDigits('R$ 12,3'), 123); // apagou o último dígito
  assert.equal(centsFromDigits(''), 0);
  assert.equal(centsFromDigits('123456789012345'), 12345678901); // limite de 11 dígitos
});

test('valor do CSV usa vírgula e não tem separador de milhar', () => {
  assert.equal(centsToDecimal(123456), '1234,56');
  assert.equal(centsToDecimal(5), '0,05');
});
