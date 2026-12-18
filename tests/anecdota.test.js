// Pruebas de «anécdota».
import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyEntry, hasText, problem } from '../games/anecdota/logic.js';

test('una anécdota vacía o con espacios no se puede finalizar', () => {
  assert.equal(hasText(emptyEntry()), false);
  assert.match(problem({ text: ' \n ' }), /Escribe o dicta/);
  assert.equal(problem({ text: 'Me caí al río.' }), null);
});
