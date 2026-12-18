// Pruebas de lo que comparten anécdota y verdades: tandas, votos y puntos.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../games/votos/logic.js';

const PEOPLE = ['ana', 'bea', 'carlos', 'david', 'eva'];
/** Partida de prueba con los textos finalizados de `written`. */
function setup(written = PEOPLE) {
  const state = V.newGame();
  const book = V.newBook(state.id, PEOPLE);
  written.forEach((id) => { book.entries[id] = { text: id, done: true }; });
  return { state, book };
}
const pointsOf = (state) => Object.fromEntries(V.scores(state, PEOPLE).map((e) => [e.id, e.points]));

test('solo se juegan los textos finalizados y no jugados', () => {
  const { state, book } = setup(['ana', 'bea']);
  book.entries.carlos = { text: 'a medias', done: false };
  assert.deepEqual(V.pendingIds(state, book), ['ana', 'bea']);
  assert.deepEqual(V.unwrittenIds(book), ['carlos', 'david', 'eva']);
  const s = V.startTanda(state, book, 6, undefined, () => 0);
  assert.equal(V.currentRound(s).author, 'ana');
  assert.deepEqual(V.pendingIds(s, book), ['bea']);
});

test('la tanda se ajusta a los textos que quedan y nadie se repite', () => {
  const { state, book } = setup();
  let s = V.startTanda(state, book, 3);
  assert.deepEqual(s.tanda, { n: 1, size: 3 });
  while (!V.tandaOver(s, book)) s = V.nextRound(s, book);
  assert.equal(V.roundInTanda(s), 3);
  s = V.startTanda(s, book, 3); // solo quedan 2
  assert.deepEqual(s.tanda, { n: 2, size: 2 });
  while (!V.tandaOver(s, book)) s = V.nextRound(s, book);
  assert.equal(s.rounds.length, 5);
  assert.equal(new Set(s.rounds.map((r) => r.author)).size, 5);
  assert.equal(V.startTanda(s, book, 3), s); // sin textos no empieza nada
});

test('quien se incorpora entre tandas puede escribir, votar y sale con 0 puntos', () => {
  const { state, book } = setup(['ana']);
  const s = V.startTanda(state, book, 6);
  assert.equal(V.tandaOver(s, book), true);
  book.participants = [...PEOPLE, 'tarde'];
  book.entries.tarde = { text: 'x', done: true };
  assert.deepEqual(V.pendingIds(s, book), ['tarde']);
  assert.deepEqual(V.scores(s, book.participants).at(-1), { id: 'tarde', points: 0 });
});

test('estado de cada persona en la lista', () => {
  const { state, book } = setup(['ana', 'bea']);
  book.entries.carlos = { text: 'hola', done: false };
  book.entries.david = { text: ' ', done: false };
  const s = V.startTanda(state, book, 1, undefined, () => 0);
  const hasText = (e) => e.text.trim() !== '';
  assert.deepEqual(PEOPLE.map((id) => V.entryStatus(s, book, id, hasText)), ['jugada', 'escrita', 'medias', 'falta', 'falta']);
});

test('votar, cambiar el voto y quitarlo', () => {
  let votes = V.toggleVote({}, 'ana', 'bea');
  votes = V.toggleVote(votes, 'ana', 'carlos');
  assert.deepEqual(votes, { ana: 'carlos' });
  assert.deepEqual(V.missingVoters(votes, ['ana', 'bea']), ['bea']);
  assert.deepEqual(V.votersOf(votes, 'carlos'), ['ana']);
  assert.deepEqual(V.toggleVote(votes, 'ana', 'carlos'), {});
  // La posición 0 es un voto válido (primera frase), no «sin votar».
  assert.deepEqual(V.missingVoters({ ana: 0 }, ['ana']), []);
});

test('el voto del autor se apunta pero no suma ni engaña, y quien no vota no cuenta', () => {
  const { state, book } = setup();
  let s = V.startTanda(state, book, 1, undefined, () => 0); // autora: ana
  s = V.updateRound(s, { votes: { ana: 'bea', bea: 'ana', carlos: 'bea', david: 'bea' } }); // eva no vota
  assert.ok(V.missingVoters(V.currentRound(s).votes, PEOPLE).includes('eva'));
  assert.deepEqual(pointsOf(s), { ana: 0, bea: 0, carlos: 0, david: 0, eva: 0 }); // aún sin descubrir
  s = V.updateRound(s, { authorShown: true });
  assert.deepEqual(pointsOf(s), { ana: 2, bea: 1, carlos: 0, david: 0, eva: 0 });
});

test('la segunda votación suma aparte y solo al descubrir la mentira', () => {
  const round = { author: 'ana', votes: { bea: 'ana', carlos: 'bea' }, authorShown: true, lieVotes: { bea: 0, carlos: 2, david: 1 }, lieShown: false, lie: 0 };
  const s = { ...V.newGame(), rounds: [round] };
  assert.deepEqual(pointsOf(s), { ana: 1, bea: 1, carlos: 0, david: 0, eva: 0 });
  assert.deepEqual(pointsOf(V.updateRound(s, { lieShown: true })), { ana: 3, bea: 2, carlos: 0, david: 0, eva: 0 });
});

test('cifras al terminar antes de tiempo', () => {
  const { state, book } = setup(['ana', 'bea', 'carlos']);
  assert.equal(V.finishCounts(state, book).scored, false);
  const s = V.startTanda(state, book, 2);
  assert.deepEqual(V.finishCounts(s, book), { scored: false, pending: 2, unwritten: 2, open: true });
});
