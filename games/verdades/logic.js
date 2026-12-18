// Lógica pura de «2 verdades, 1 mentira»: las tres frases, la mentira y su orden al leerlas.
import { shuffle } from '../../core/people.js';

export const emptyEntry = () => ({ phrases: ['', '', ''], lie: null, done: false });
export const hasText = (entry) => entry.lie !== null || entry.phrases.some((p) => p.trim() !== '');
/** Motivo por el que no se puede finalizar, o null si está completo. */
export function problem(entry) {
  const empty = entry.phrases.findIndex((p) => p.trim() === '');
  if (empty >= 0) return `Falta la frase ${empty + 1}.`;
  return entry.lie === null ? 'Marca cuál de las tres frases es la mentira.' : null;
}

/** Orden de lectura, que se guarda con la ronda: order[posición] = número de la frase original. */
export const roundExtras = (rnd) => ({ order: shuffle([0, 1, 2], rnd), lieVotes: {}, lieShown: false });
export const shownPhrases = (entry, round) => round.order.map((i) => entry.phrases[i]);
/** Posición en pantalla (0, 1 o 2) de la mentira. */
export const liePosition = (entry, round) => round.order.indexOf(entry.lie);
