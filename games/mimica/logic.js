// Lógica pura de mímica: equipos, rotación de actores, puntos y cierre de partida.

/** players: [{id, teamId}]. Los equipos salen en el orden en que aparecen. */
export function createGame(players, nivel) {
  const teams = [];
  for (const { id, teamId } of players) {
    let team = teams.find((t) => t.id === teamId);
    if (!team) teams.push(team = { id: teamId, members: [] });
    team.members.push(id);
  }
  return {
    teams, // se guardan aquí: cambiar a alguien de equipo no altera una partida empezada
    nivel,
    turns: [], // [{teamId, actor, guesser}]; guesser null = no acertada
    phase: 'turno', // turno → cuenta → fin → quien → resultado → turno…
    word: null, // palabra en juego (copia)
    discarded: [], // rechazadas en este turno: no vuelven a salir hasta agotar las demás
    endsAt: null, // hora de fin del tiempo: una recarga no lo alarga
    seconds: null,
  };
}

/** Equipos con una sola persona: no pueden jugar, porque nadie podría adivinar. */
export const lonelyTeams = (players) => createGame(players).teams.filter((t) => t.members.length === 1);

/** Equipo y actor del turno. El actor rota dentro de su equipo. */
export function currentTurn(s) {
  const team = s.teams[s.turns.length % s.teams.length];
  return { team, actor: team.members[completeRounds(s) % team.members.length] };
}
/** Rondas completas: todos los equipos han tenido los mismos turnos. */
export const completeRounds = (s) => Math.floor(s.turns.length / s.teams.length);
export const roundClosed = (s) => s.turns.length > 0 && s.turns.length % s.teams.length === 0;

/** Segundos que quedan de verdad, nunca más de los que había. */
export const secondsLeft = (s, now = Date.now()) => Math.min(s.seconds, Math.max(0, (s.endsAt - now) / 1000));

/** Apunta el turno. `guesser`: quién la ha adivinado, o null si no se ha acertado. */
export function markTurn(s, guesser) {
  const { team, actor } = currentTurn(s);
  return { ...s, turns: [...s.turns, { teamId: team.id, actor, guesser }], phase: 'resultado' };
}
/** Prepara el turno siguiente con el mismo nivel. */
export const nextTurn = (s) => ({ ...s, phase: 'turno', word: null, discarded: [], endsAt: null, seconds: null });

/** Puntos de una lista de turnos: 1 al equipo, 1 al actor y 1 a quien adivina. */
export function scores(s, turns = s.turns) {
  const hits = turns.filter((t) => t.guesser);
  return {
    people: s.teams.flatMap((t) => t.members)
      .map((id) => ({ id, points: hits.filter((h) => h.actor === id || h.guesser === id).length })),
    teams: s.teams.map((t) => ({ id: t.id, points: hits.filter((h) => h.teamId === t.id).length })),
  };
}

/** Resultado para el marcador general, o null si aún no han jugado todos los equipos. */
export function finish(s) {
  if (!s || completeRounds(s) === 0) return null;
  const extra = s.turns.length % s.teams.length;
  return {
    ...scores(s, s.turns.slice(0, s.turns.length - extra)), // solo rondas completas
    ...(extra > 0 && {
      warning: `No todos los equipos han tenido los mismos turnos: ${extra === 1 ? 'no contará el último' : `no contarán los últimos ${extra}`}. Si acabáis la ronda antes, contará todo.`,
    }),
  };
}
