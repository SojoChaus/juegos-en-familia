// Personas, equipos y coordinador.
import * as store from './store.js';

export const LEVELS = [
  { id: 'nino', label: 'Niño' },
  { id: 'joven', label: 'Joven' },
  { id: 'adulto', label: 'Adulto' },
];
const TEAM_COLORS = ['#b3261e', '#1a5fb4', '#1d6f42', '#8a4b00', '#6b3fa0', '#00696f'];
const DEFAULT_TEAMS = [
  { id: 't1', name: 'Equipo Rojo', color: TEAM_COLORS[0] },
  { id: 't2', name: 'Equipo Azul', color: TEAM_COLORS[1] },
  { id: 't3', name: 'Equipo Verde', color: TEAM_COLORS[2] },
];

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// --- Equipos ---
export const getTeams = () => store.get('teams', DEFAULT_TEAMS);
export const getTeam = (id) => getTeams().find((t) => t.id === id) ?? null;
export function addTeam(name) {
  const teams = getTeams();
  const color = TEAM_COLORS.find((c) => !teams.some((t) => t.color === c)) ?? TEAM_COLORS[0];
  const team = { id: newId(), name: name.trim(), color };
  store.set('teams', [...teams, team]);
  return team;
}
export function renameTeam(id, name) {
  store.set('teams', getTeams().map((t) => (t.id === id ? { ...t, name: name.trim() } : t)));
}
/** Solo se borra un equipo vacío, y siempre queda al menos uno. */
export function removeTeam(id) {
  const teams = getTeams();
  if (teams.length < 2 || getPeople().some((p) => p.teamId === id)) return false;
  return store.set('teams', teams.filter((t) => t.id !== id));
}

// --- Personas ---
/** Todas, incluidas las retiradas, que se conservan para no perder sus resultados. */
export const getAllPeople = () => store.get('people', []);
/** Solo las que están en activo. */
export const getPeople = () => getAllPeople().filter((p) => !p.removed);
export const getPerson = (id) => getAllPeople().find((p) => p.id === id) ?? null;
export const personName = (id) => getPerson(id)?.name ?? 'Alguien';

export function nameTaken(name, exceptId = null) {
  const norm = (s) => s.trim().toLocaleLowerCase('es');
  return getPeople().some((p) => p.id !== exceptId && norm(p.name) === norm(name));
}
/** Devuelve la persona creada, o null si el nombre está vacío o repetido. */
export function addPerson({ name, teamId, level = 'adulto' }) {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!clean || nameTaken(clean)) return null;
  const person = { id: newId(), name: clean, teamId: teamId ?? getTeams()[0].id, level };
  store.set('people', [...getAllPeople(), person]);
  return person;
}
export function updatePerson(id, changes) {
  store.set('people', getAllPeople().map((p) => (p.id === id ? { ...p, ...changes } : p)));
}
export function removePerson(id) {
  updatePerson(id, { removed: true });
  if (getCoordinatorId() === id) setCoordinatorId(null);
}

// --- Coordinador ---
export const getCoordinatorId = () => store.get('coordinator', null);
export const setCoordinatorId = (id) => store.set('coordinator', id);

// --- Utilidades ---
/** Orden de turnos alternando equipos: Rojo, Azul, Verde, Rojo… */
export function interleaveByTeam(people) {
  const groups = new Map();
  for (const p of people) {
    if (!groups.has(p.teamId)) groups.set(p.teamId, []);
    groups.get(p.teamId).push(p);
  }
  const lists = [...groups.values()];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  const out = [];
  for (let i = 0; i < longest; i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}

/** Baraja una copia (Fisher-Yates). `rnd` se puede fijar en las pruebas. */
export function shuffle(list, rnd = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
