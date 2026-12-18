// Puestos, premios y marcador general.
import * as store from './store.js';
import { getPerson, newId } from './people.js';

const AWARDS = [5, 3, 2]; // 1.º, 2.º y 3.º; el resto recibe 1

/** Ordena de más a menos puntos y asigna puesto. Empates: 1.º, 1.º, 3.º. */
export function rank(entries) {
  const sorted = [...entries].sort((a, b) => b.points - a.points);
  let place = 0;
  return sorted.map((e, i) => {
    if (i === 0 || e.points !== sorted[i - 1].points) place = i + 1;
    return { ...e, place };
  });
}

/** Añade los puntos del marcador general. Con 0 puntos solo se recibe 1 por participar. */
export function withAwards(entries) {
  return rank(entries).map((e) => ({ ...e, award: e.points > 0 ? AWARDS[e.place - 1] ?? 1 : 1 }));
}

/** Media de puntos por participante de cada equipo. */
export function teamMeans(people, teamOf = (id) => getPerson(id)?.teamId) {
  const acc = new Map();
  for (const { id, points } of people) {
    const teamId = teamOf(id);
    if (!teamId) continue;
    const t = acc.get(teamId) ?? { sum: 0, n: 0 };
    acc.set(teamId, { sum: t.sum + points, n: t.n + 1 });
  }
  // Redondeo a 4 decimales: evita que dos medias iguales se desempaten por error de coma flotante.
  return [...acc].map(([id, { sum, n }]) => ({ id, points: Math.round((sum / n) * 1e4) / 1e4 }));
}

/** Convierte el resultado de una partida en sus clasificaciones con premios. */
export function buildResult(gameId, { people, teams }) {
  return {
    id: newId(),
    gameId,
    date: new Date().toISOString(),
    teamsByMean: !teams,
    people: withAwards(people),
    teams: withAwards(teams ?? teamMeans(people)),
  };
}

export const getResults = () => store.get('results', []);
export const addResult = (result) => store.set('results', [...getResults(), result]);
export const removeResult = (id) => store.set('results', getResults().filter((r) => r.id !== id));

/** Marcador general: suma de premios. `kind` es 'people' o 'teams'. */
export function overall(kind, results = getResults()) {
  const acc = new Map();
  for (const r of results) for (const e of r[kind]) acc.set(e.id, (acc.get(e.id) ?? 0) + e.award);
  return rank([...acc].map(([id, points]) => ({ id, points })));
}
