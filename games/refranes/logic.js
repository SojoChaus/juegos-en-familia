// Lógica pura de refranes: turnos, puntos y cierre de partida.
import { interleaveByTeam } from '../../core/people.js';

/** players: [{id, teamId, level}] */
export const createGame = (players) => ({
  order: interleaveByTeam(players).map((p) => p.id), // Rojo, Azul, Verde, Rojo…
  levels: Object.fromEntries(players.map((p) => [p.id, p.level])), // nivel propuesto a cada persona
  turns: [], // [{id, ok}] en el orden en que se han jugado
  phase: 'turno', // turno → cuenta → fin → solucion → turno… y «vuelta» al cerrar cada vuelta
  current: null, // refrán en juego (copia: editar el contenido no lo cambia a mitad de turno)
});

export const currentPlayer = (s) => s.order[s.turns.length % s.order.length];
/** Vueltas completas: todos han jugado lo mismo. */
export const completeRounds = (s) => Math.floor(s.turns.length / s.order.length);
export const roundClosed = (s) => s.turns.length > 0 && s.turns.length % s.order.length === 0;
/** Vuelta y turno que se están jugando, empezando en 1. */
export const position = (s) => ({ round: completeRounds(s) + 1, turn: (s.turns.length % s.order.length) + 1, of: s.order.length });

/** Apunta el resultado y pasa al turno siguiente o al final de la vuelta. */
export function markTurn(s, ok) {
  const next = { ...s, turns: [...s.turns, { id: currentPlayer(s), ok }], current: null };
  return { ...next, phase: roundClosed(next) ? 'vuelta' : 'turno' };
}

/** Puntos de todos los participantes, contando solo las vueltas completas. */
export function peoplePoints(s) {
  const counted = s.turns.slice(0, completeRounds(s) * s.order.length);
  return s.order.map((id) => ({ id, points: counted.filter((t) => t.id === id && t.ok).length }));
}

/** Resultado para el marcador general, o null si no hay ninguna vuelta completa. */
export function finish(s) {
  if (!s || completeRounds(s) === 0) return null;
  const extra = s.turns.length % s.order.length;
  return {
    people: peoplePoints(s),
    ...(extra > 0 && {
      warning: `La vuelta está a medias. Para que todos tengan los mismos turnos, ${extra === 1 ? 'no contará el último turno' : `no contarán los últimos ${extra} turnos`}. Si la acabáis antes, contará todo.`,
    }),
  };
}
