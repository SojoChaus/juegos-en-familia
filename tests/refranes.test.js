// Pruebas de refranes: turnos iguales, puntos, cierre a medias y refranes gastados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, currentPlayer, markTurn, peoplePoints, finish, position } from '../games/refranes/logic.js';
import { pick, isSpent } from '../games/contenido/logic.js';

const players = ['r1', 'r2', 'r3', 'a1', 'a2', 'v1'].map((id) => ({ id, teamId: id[0], level: 'adulto' }));
/** Juega n turnos; `ok` decide si cada persona acierta. */
const play = (s, n, ok = () => true) => {
  for (let i = 0; i < n; i++) s = markTurn(s, ok(currentPlayer(s)));
  return s;
};

test('alterna equipos y todos juegan lo mismo en cada vuelta', () => {
  const s = createGame(players);
  assert.deepEqual(s.order, ['r1', 'a1', 'v1', 'r2', 'a2', 'r3']);
  const two = play(s, 12);
  for (const p of players) assert.equal(two.turns.filter((t) => t.id === p.id).length, 2);
});

test('la vuelta se cierra solo cuando han jugado todos', () => {
  const s = createGame(players);
  assert.equal(play(s, 5).phase, 'turno');
  assert.equal(play(s, 6).phase, 'vuelta');
  assert.deepEqual(position(play(s, 7)), { round: 2, turn: 2, of: 6 });
});

test('1 punto por acierto y 0 por fallo, con todos los participantes', () => {
  const s = play(createGame(players), 12, (id) => id[0] === 'r');
  assert.deepEqual(finish(s), { people: s.order.map((id) => ({ id, points: id[0] === 'r' ? 2 : 0 })) });
});

test('sin vuelta completa no se puntúa; a medias, solo cuentan las completas', () => {
  const s = createGame(players);
  assert.equal(finish(null), null);
  assert.equal(finish(s), null);
  assert.equal(finish(play(s, 5)), null);
  const half = finish(play(s, 8));
  assert.ok(half.people.every((p) => p.points === 1));
  assert.match(half.warning, /últimos 2 turnos/);
  assert.match(finish(play(s, 7)).warning, /el último turno/);
});

test('marcar un turno no modifica el estado anterior (necesario para deshacer)', () => {
  const s = createGame(players);
  markTurn(s, true);
  assert.equal(s.turns.length, 0);
  assert.ok(peoplePoints(s).every((p) => p.points === 0));
});

test('ningún refrán se repite hasta agotar el nivel; entonces se recicla avisando', () => {
  const list = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  let used = ['otro-nivel'];
  let last = null;
  const draw = () => {
    const r = pick(list, used, last ? [last] : []);
    last = r.item.id;
    used = [...r.used, last];
    return r;
  };
  const first = [draw(), draw(), draw(), draw()];
  assert.equal(new Set(first.map((r) => r.item.id)).size, 4);
  assert.ok(first.every((r) => !r.recycled));
  assert.ok(isSpent(list, used));
  const before = last;
  const again = draw();
  assert.ok(again.recycled);
  assert.notEqual(again.item.id, before); // nunca el mismo dos veces seguidas
  assert.deepEqual(used, ['otro-nivel', again.item.id]); // los de otros niveles siguen gastados
});

test('un nivel sin refranes no rompe el juego', () => {
  assert.equal(pick([], ['x']).item, null);
  assert.equal(isSpent([], ['x']), false);
  assert.equal(pick([{ id: 'a' }], ['a'], ['a']).item.id, 'a'); // con uno solo, se repite
});
