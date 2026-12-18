// Pruebas de «El precio justo»: lectura de precios, puestos y puntos.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../games/precio/logic.js';

test('precios aceptados', () => {
  const ok = {
    '1.234,50': 123450, '12,5': 1250, '12.50': 1250, '3 €': 300, '3€': 300, '€ 3': 300, '3 euros': 300, ' 7 ': 700,
    '1234,5': 123450, '0,05': 5, 0: 0, '1.234': 123400, '12.345.678,90': 1234567890, '19,99': 1999, '1,10': 110,
  };
  for (const [text, cents] of Object.entries(ok)) assert.equal(L.parsePrice(text), cents, text);
});

test('lo que no es un precio se rechaza', () => {
  for (const text of ['', '  ', '€', 'doce', '-3', '1,234', '12,', '12.', ',5', '1.23.4', '1,2,3', '0.500', '1.2345', '1,234.50', '1 2', '3e2', '1234.567', '1234567890', null, undefined]) {
    assert.equal(L.parsePrice(text), null, String(text));
  }
});

test('escribir los céntimos', () => {
  assert.equal(L.formatPrice(123450), '1.234,50 €');
  assert.equal(L.formatPrice(5), '0,05 €');
  for (const cents of [0, 1, 99, 100, 1999, 123456789]) assert.equal(L.parsePrice(L.formatPrice(cents)), cents);
});

const round = (bets, absent = [], cents = 1000) => ({ productId: 'x', name: 'x', cents, bets, absent, shown: true });
const result = (bets, absent) => L.rankBets(round(bets, absent), Object.keys(bets)).map((b) => [b.id, b.place, b.points]);

test('da igual pasarse o quedarse corto, y los empates comparten puesto y puntos', () => {
  assert.deepEqual(result({ a: '9', b: '11', c: '12', d: '13' }), [['a', 1, 3], ['b', 1, 3], ['c', 3, 1], ['d', 4, 0]]);
  assert.deepEqual(result({ a: '9', b: '12', c: '8', d: '20' }), [['a', 1, 3], ['b', 2, 2], ['c', 2, 2], ['d', 4, 0]]);
});

test('quien lo clava suma 2 más, aunque sean varios', () => {
  assert.deepEqual(result({ a: '10', b: '10,00', c: '10,01' }), [['a', 1, 5], ['b', 1, 5], ['c', 3, 1]]);
});

test('los ausentes no puntúan ni bloquean; una apuesta mal escrita, sí', () => {
  const people = ['a', 'b', 'c'];
  const r = round({ a: '3', b: 'x' }, ['c']);
  assert.deepEqual(L.missingBets(r, people), ['b']);
  assert.equal(L.canShow(r, people), false);
  assert.equal(L.canShow({ ...r, absent: ['b', 'c'] }, people), true);
  assert.equal(L.canShow({ ...r, absent: people }, people), false); // alguien tiene que apostar
  assert.deepEqual(result({ a: '3', b: '10' }, ['b']), [['a', 1, 3]]);
});

test('los productos no se repiten y solo puntúan las rondas mostradas', () => {
  const products = [{ id: 'p', name: 'Pan', cents: 100 }, { id: 'q', name: 'Queso', cents: 900 }];
  let s = L.nextRound(L.newGame(['a', 'b']), products, () => 0);
  assert.equal(s.rounds[0].name, 'Pan');
  s.rounds[0].bets = { a: '1', b: '2' };
  assert.deepEqual(L.scores(s), [{ id: 'a', points: 0 }, { id: 'b', points: 0 }]);
  s.rounds[0].shown = true;
  assert.deepEqual(L.scores(s), [{ id: 'a', points: 5 }, { id: 'b', points: 2 }]);
  s = L.nextRound(s, products);
  assert.equal(s.rounds[1].name, 'Queso');
  assert.equal(L.nextRound(s, products), s); // agotados
});

test('validación de productos', () => {
  const list = [{ id: 'p', name: 'Pan', cents: 100 }];
  assert.match(L.productProblem(list, { name: ' ', price: '1' }), /nombre/);
  assert.match(L.productProblem(list, { name: 'PAN ', price: '1' }), /ya está/);
  assert.equal(L.productProblem(list, { id: 'p', name: 'pan', price: '1' }), null); // editarse a sí mismo
  assert.match(L.productProblem(list, { name: 'Vino', price: '0' }), /precio/);
  assert.match(L.productProblem(list, { name: 'Vino', price: 'caro' }), /precio/);
});
