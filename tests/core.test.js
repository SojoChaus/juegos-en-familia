// Pruebas de la base: puestos, premios, medias, turnos y copia de seguridad.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rank, withAwards, teamMeans, overall, buildResult } from '../core/scoring.js';
import { interleaveByTeam, shuffle, addPerson, getPeople, removePerson, getPerson } from '../core/people.js';
import * as store from '../core/store.js';

test('los empates comparten puesto y se salta el siguiente', () => {
  const r = rank([{ id: 'a', points: 1 }, { id: 'b', points: 3 }, { id: 'c', points: 3 }]);
  assert.deepEqual(r.map((e) => [e.id, e.place]), [['b', 1], ['c', 1], ['a', 3]]);
});

test('premios 5-3-2-1 y solo 1 con cero puntos', () => {
  const award = (points) => withAwards(points.map((p, i) => ({ id: String(i), points: p }))).map((e) => e.award);
  assert.deepEqual(award([9, 7, 5, 3, 1]), [5, 3, 2, 1, 1]);
  assert.deepEqual(award([4, 4, 2]), [5, 5, 2]);
  assert.deepEqual(award([0, 0, 0]), [1, 1, 1]); // nadie puntúa: nadie gana
  assert.deepEqual(award([2, 0, 0]), [5, 1, 1]);
});

test('los equipos se comparan por la media', () => {
  const teamOf = (id) => id[0];
  const means = teamMeans([{ id: 'r1', points: 2 }, { id: 'r2', points: 0 }, { id: 'a1', points: 2 }], teamOf);
  assert.deepEqual(means, [{ id: 'r', points: 1 }, { id: 'a', points: 2 }]);
});

test('el marcador general suma los premios de cada partida', () => {
  const g = (people) => buildResult('x', { people, teams: [{ id: 't1', points: 1 }] });
  const total = overall('people', [g([{ id: 'a', points: 9 }, { id: 'b', points: 1 }]), g([{ id: 'b', points: 1 }])]);
  assert.deepEqual(total.map((e) => [e.id, e.points]), [['b', 8], ['a', 5]]);
});

test('los turnos alternan equipos', () => {
  const p = (id) => ({ id, teamId: id[0] });
  assert.deepEqual(interleaveByTeam(['r1', 'r2', 'r3', 'a1', 'v1', 'v2'].map(p)).map((x) => x.id), ['r1', 'a1', 'v1', 'r2', 'v2', 'r3']);
});

test('barajar conserva los elementos y no toca el original', () => {
  const list = [1, 2, 3, 4, 5];
  assert.deepEqual(shuffle(list).sort(), list);
  assert.deepEqual(list, [1, 2, 3, 4, 5]);
});

test('nombres repetidos o vacíos no se aceptan; retirar conserva a la persona', () => {
  store.wipe();
  const ana = addPerson({ name: ' Ana ' });
  assert.equal(ana.name, 'Ana');
  assert.equal(addPerson({ name: 'ana' }), null);
  assert.equal(addPerson({ name: '  ' }), null);
  removePerson(ana.id);
  assert.equal(getPeople().length, 0);
  assert.equal(getPerson(ana.id).name, 'Ana');
});

test('la copia se recupera y una copia falsa no borra nada', () => {
  store.wipe();
  store.set('results', [1]);
  const backup = JSON.parse(JSON.stringify(store.exportAll()));
  store.set('results', [1, 2]);
  assert.throws(() => store.importAll({ hola: 1 }));
  assert.deepEqual(store.get('results'), [1, 2]);
  store.importAll(backup);
  assert.deepEqual(store.get('results'), [1]);
});
