// Lógica pura que comparten «anécdota» y «2 verdades, 1 mentira»: cuaderno, tandas, votos y puntos.
//
// Los datos van en dos sitios a propósito:
// - ESTADO de la partida (ctx.state): fase, tanda y rondas con sus votos. Es lo que «Deshacer» restaura.
// - CUADERNO (ctx.persist): participantes y textos. «Deshacer» no lo toca: si alguien escribe entre
//   dos tandas y después se deshace el último punto, su texto no se pierde.
import { newId } from '../../core/people.js';

export const newGame = () => ({ id: newId(), phase: 'lista', tanda: null, rounds: [], open: null });
export const newBook = (gameId, participants) => ({ game: gameId, participants, entries: {} });

// --- Escritura ---
/** Personas que ya han salido, incluida la ronda en juego: su texto ya no se puede tocar. */
const usedIds = (state) => state.rounds.map((r) => r.author);

/** Con texto finalizado y sin jugar. */
export function pendingIds(state, book) {
  const used = usedIds(state);
  return book.participants.filter((id) => book.entries[id]?.done && !used.includes(id));
}
/** Participantes que no han finalizado su texto. */
export const unwrittenIds = (book) => book.participants.filter((id) => !book.entries[id]?.done);

/** Estado de una persona en la lista. `hasText` lo decide cada juego. */
export function entryStatus(state, book, id, hasText) {
  if (usedIds(state).includes(id)) return 'jugada';
  const entry = book.entries[id];
  if (entry?.done) return 'escrita';
  return entry && hasText(entry) ? 'medias' : 'falta';
}

// --- Tandas ---
export const currentRound = (state) => state.rounds.at(-1) ?? null;
/** Cambia la última ronda sin modificar el estado recibido. */
export const updateRound = (state, changes) => ({
  ...state, rounds: [...state.rounds.slice(0, -1), { ...currentRound(state), ...changes }],
});

/** Saca al azar un texto pendiente. `extras(rnd)` añade datos propios del juego (p. ej., el orden de las frases). */
export function nextRound(state, book, extras = () => ({}), rnd = Math.random) {
  const pending = pendingIds(state, book);
  if (pending.length === 0) return state;
  const author = pending[Math.floor(rnd() * pending.length)];
  const round = { author, tanda: state.tanda.n, votes: {}, authorShown: false, ...extras(rnd) };
  return { ...state, phase: 'leer', open: null, rounds: [...state.rounds, round] };
}
/** Empieza una tanda. Si quedan menos textos que el tamaño configurado, se juegan los que haya. */
export function startTanda(state, book, size, extras, rnd) {
  const n = Math.min(size, pendingIds(state, book).length);
  if (n === 0) return state;
  return nextRound({ ...state, tanda: { n: (state.tanda?.n ?? 0) + 1, size: n } }, book, extras, rnd);
}
/** Qué número hace la ronda actual dentro de su tanda (1, 2, 3…). */
export const roundInTanda = (state) => state.rounds.filter((r) => r.tanda === state.tanda?.n).length;
export const tandaOver = (state, book) => roundInTanda(state) >= state.tanda.size || pendingIds(state, book).length === 0;

// --- Votos: { votante: elegido } ---
/** Marca el voto o, si ya era ese, lo quita. Cada persona tiene un solo voto: marcar otro lo cambia. */
export function toggleVote(votes, voter, target) {
  const next = { ...votes };
  if (next[voter] === target) delete next[voter]; else next[voter] = target;
  return next;
}
export const missingVoters = (votes, voters) => voters.filter((id) => votes[id] === undefined);
export const votersOf = (votes, target) => Object.keys(votes).filter((id) => votes[id] === target);

/** Aciertos y engañados. El voto del autor se ignora y quien no ha votado no aparece. */
export function tally(votes, author, truth) {
  const others = Object.entries(votes).filter(([voter]) => voter !== author);
  return {
    hits: others.filter(([, target]) => target === truth).map(([voter]) => voter),
    fooled: others.filter(([, target]) => target !== truth).map(([voter]) => voter),
  };
}

// --- Puntos ---
/**
 * Puntos de todos los participantes, también los que llevan 0. Se calculan siempre desde las rondas
 * y solo cuentan las votaciones ya descubiertas: una ronda a medias no suma ni da pistas.
 */
export function scores(state, participants) {
  const points = new Map(participants.map((id) => [id, 0]));
  const add = (id, n) => points.has(id) && points.set(id, points.get(id) + n);
  const count = (votes, author, truth) => {
    const { hits, fooled } = tally(votes, author, truth);
    hits.forEach((id) => add(id, 1)); // 1 punto por acertar
    add(author, fooled.length); //       1 punto al autor por cada engañado
  };
  for (const r of state.rounds) {
    if (r.authorShown) count(r.votes, r.author, r.author);
    if (r.lieShown) count(r.lieVotes, r.author, r.lie); // solo en «2 verdades, 1 mentira»
  }
  return [...points].map(([id, n]) => ({ id, points: n }));
}

/** Cifras para el aviso de «Terminar». Solo números: los nombres podrían dar pistas. */
export const finishCounts = (state, book) => ({
  scored: state.rounds.some((r) => r.authorShown),
  pending: pendingIds(state, book).length,
  unwritten: unwrittenIds(book).length,
  open: ['leer', 'votar', 'votar2'].includes(state.phase),
});
