// Lógica pura de «El precio justo»: leer precios, comparar apuestas y puntuar. Todo en céntimos enteros.
import { rank } from '../../core/scoring.js';

/**
 * Convierte lo escrito en céntimos enteros, o devuelve null si no es un precio.
 *
 * Cómo se resuelve la ambigüedad del punto: un precio tiene como mucho 2 decimales, así que
 * - punto seguido de 1 o 2 cifras al final: decimales. «12.5» y «12.50» son 12,50 €.
 * - punto seguido de exactamente 3 cifras: miles. «1.234» son 1.234 €, no 1,23 €.
 * La coma es siempre decimal; «1,234» se rechaza, porque no hay precios con 3 decimales.
 * La pantalla enseña al lado cómo se ha entendido, para corregirlo si no era eso.
 */
export function parsePrice(text) {
  const clean = String(text ?? '').trim().replace(/\s*(€|euros?|eur)$/i, '').replace(/^€\s*/, '');
  const match = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(clean) //            1234  12,5  12.50
    ?? /^([1-9]\d{0,2}(?:\.\d{3}){1,2})(?:,(\d{1,2}))?$/.exec(clean); // 1.234  1.234,50
  if (!match) return null;
  const euros = Number(match[1].replaceAll('.', ''));
  const cents = Number((match[2] ?? '').padEnd(2, '0')); // «,5» son 50 céntimos
  return euros * 100 + cents; // solo enteros: sin errores de coma flotante
}

/** 123450 → «1.234,50 €». `always` pone el punto también en los miles de 4 cifras. */
export const formatPrice = (cents) =>
  `${Math.floor(cents / 100).toLocaleString('es-ES', { useGrouping: 'always' })},${String(cents % 100).padStart(2, '0')} €`;

// --- Productos ---
/** Motivo por el que no se puede guardar un producto, o null. `id` es el que se está editando. */
export function productProblem(products, { id = null, name, price }) {
  const norm = (s) => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');
  if (!norm(name)) return 'Escribe el nombre del producto.';
  if (products.some((p) => p.id !== id && norm(p.name) === norm(name))) return 'Ese producto ya está en la lista.';
  if (!(parsePrice(price) > 0)) return 'Escribe un precio válido, por ejemplo 12,50.'; // null > 0 es falso
  return null;
}
/** Productos que aún no han salido en esta partida. */
export const remaining = (state, products) =>
  products.filter((p) => !state?.rounds.some((r) => r.productId === p.id));

// --- Rondas ---
export const newGame = (participants) => ({ participants, phase: 'apuestas', rounds: [] });
/** Saca un producto al azar. Se copian nombre y precio: editar la lista no altera lo ya jugado. */
export function nextRound(state, products, rnd = Math.random) {
  const left = remaining(state, products);
  if (left.length === 0) return state;
  const p = left[Math.floor(rnd() * left.length)];
  const round = { productId: p.id, name: p.name, cents: p.cents, bets: {}, absent: [], shown: false };
  return { ...state, phase: 'apuestas', rounds: [...state.rounds, round] };
}
/** Quién falta por apostar. Los ausentes no cuentan; una apuesta mal escrita, sí. */
export const missingBets = (round, participants) =>
  participants.filter((id) => !round.absent.includes(id) && parsePrice(round.bets[id]) === null);
/** Se puede mostrar el resultado si no falta nadie y al menos una persona ha apostado. */
export const canShow = (round, participants) =>
  missingBets(round, participants).length === 0 && round.absent.length < participants.length;

const POINTS = [3, 2, 1]; // 1.º, 2.º y 3.º
const EXACT_BONUS = 2;
/** Apuestas de más a menos cercana: [{id, cents, diff, place, exact, points}]. Empates: 1.º, 1.º, 3.º. */
export function rankBets(round, participants) {
  const bets = participants.filter((id) => !round.absent.includes(id)).map((id) => {
    const cents = parsePrice(round.bets[id]);
    return { id, cents, diff: Math.abs(cents - round.cents) };
  });
  // `rank` ordena de más a menos puntos: con la distancia en negativo, gana la menor.
  return rank(bets.map((b) => ({ ...b, points: -b.diff }))).map((b) => ({
    ...b, exact: b.diff === 0, points: (POINTS[b.place - 1] ?? 0) + (b.diff === 0 ? EXACT_BONUS : 0),
  }));
}
/** Puntos de la partida, también los 0. Solo cuentan las rondas con el precio ya mostrado. */
export function scores(state) {
  const points = new Map(state.participants.map((id) => [id, 0]));
  for (const r of state.rounds.filter((x) => x.shown)) {
    for (const b of rankBets(r, state.participants)) points.set(b.id, points.get(b.id) + b.points);
  }
  return [...points].map(([id, n]) => ({ id, points: n }));
}
