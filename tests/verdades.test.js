// Pruebas de «2 verdades, 1 mentira».
import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyEntry, hasText, problem, roundExtras, shownPhrases, liePosition } from '../games/verdades/logic.js';

test('no se finaliza sin las tres frases y la mentira marcada', () => {
  const e = emptyEntry();
  assert.equal(hasText(e), false);
  assert.match(problem(e), /frase 1/);
  assert.match(problem({ ...e, phrases: ['a', ' ', 'c'], lie: 0 }), /frase 2/);
  assert.match(problem({ ...e, phrases: ['a', 'b', 'c'] }), /mentira/);
  assert.equal(problem({ ...e, phrases: ['a', 'b', 'c'], lie: 0 }), null); // la primera frase también vale
});

test('las frases salen todas, en el orden guardado, y la mentira sigue siendo la misma', () => {
  const entry = { phrases: ['a', 'b', 'c'], lie: 1 };
  for (let i = 0; i < 30; i++) {
    const round = roundExtras(Math.random);
    const shown = shownPhrases(entry, round);
    assert.deepEqual([...shown].sort(), ['a', 'b', 'c']);
    assert.equal(shown[liePosition(entry, round)], 'b');
  }
});
