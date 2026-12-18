// Pruebas de mímica: equipos, rotación, puntos, tiempo y palabras.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, lonelyTeams, currentTurn, markTurn, nextTurn, roundClosed, scores, finish, secondsLeft } from '../games/mimica/logic.js';
import { pick } from '../games/contenido/logic.js';

const people = (...ids) => ids.map((id) => ({ id, teamId: id[0] }));
const players = people('r1', 'r2', 'r3', 'a1', 'a2', 'v1', 'v2');
/** Juega n turnos; acierta el compañero siguiente al actor si `ok(equipo)`. */
const play = (s, n, ok = () => true) => {
  for (let i = 0; i < n; i++) {
    const { team, actor } = currentTurn(s);
    s = nextTurn(markTurn(s, ok(team.id) ? team.members.find((m) => m !== actor) : null));
  }
  return s;
};

test('un equipo con una sola persona no puede jugar', () => {
  assert.deepEqual(lonelyTeams(people('r1', 'r2', 'a1')).map((t) => t.id), ['a']);
  assert.deepEqual(lonelyTeams(players), []);
});

test('alternan los equipos y rota el actor dentro de cada uno', () => {
  const s = play(createGame(players, 'facil'), 9);
  assert.deepEqual(s.turns.map((t) => t.actor), ['r1', 'a1', 'v1', 'r2', 'a2', 'v2', 'r3', 'a1', 'v1']);
});

test('un acierto da 1 punto al equipo, 1 al actor y 1 a quien adivina', () => {
  const s = markTurn(createGame(players, 'facil'), 'r3');
  const { people: p, teams } = scores(s);
  assert.deepEqual(p.filter((x) => x.points).map((x) => [x.id, x.points]), [['r1', 1], ['r3', 1]]);
  assert.deepEqual(teams, [{ id: 'r', points: 1 }, { id: 'a', points: 0 }, { id: 'v', points: 0 }]);
});

test('el resultado incluye equipos y personas con 0', () => {
  const r = finish(play(createGame(players, 'facil'), 6, (t) => t === 'a'));
  assert.deepEqual(r.teams, [{ id: 'r', points: 0 }, { id: 'a', points: 2 }, { id: 'v', points: 0 }]);
  assert.equal(r.people.length, 7);
  assert.equal(r.warning, undefined);
});

test('solo se puntúan las rondas en que han jugado todos los equipos', () => {
  const s = createGame(players, 'medio');
  assert.equal(finish(null), null);
  assert.equal(finish(play(s, 2)), null);
  assert.ok(roundClosed(play(s, 3)));
  assert.ok(!roundClosed(play(s, 4)));
  const r = finish(play(s, 4));
  assert.deepEqual(r.teams.map((t) => t.points), [1, 1, 1]); // el 4.º turno no cuenta
  assert.match(r.warning, /el último/);
});

test('el nivel se mantiene y la palabra no pasa al turno siguiente', () => {
  const s = nextTurn(markTurn({ ...createGame(players, 'medio'), word: { id: 'x' }, discarded: ['y'] }, null));
  assert.deepEqual([s.nivel, s.word, s.discarded, s.phase], ['medio', null, [], 'turno']);
});

test('una recarga no regala tiempo, ni siquiera cambiando la hora del móvil', () => {
  const s = { endsAt: 100000, seconds: 60 };
  assert.equal(secondsLeft(s, 70000), 30);
  assert.equal(secondsLeft(s, 200000), 0);
  assert.equal(secondsLeft(s, 0), 60);
});

test('«Otra palabra» no tiene límite y lo descartado vuelve más adelante', () => {
  const list = ['a', 'b', 'c'].map((id) => ({ id }));
  let discarded = [];
  let current = null;
  const seen = [];
  for (let i = 0; i < 12; i++) { // muchas más veces que palabras hay
    const { item } = pick(list, [], current ? [...discarded, current] : []);
    assert.notEqual(item.id, current); // siempre cambia
    if (current) discarded.push(current);
    current = item.id;
    seen.push(current);
  }
  assert.equal(new Set(seen.slice(0, 3)).size, 3); // primero salen todas las distintas
});
