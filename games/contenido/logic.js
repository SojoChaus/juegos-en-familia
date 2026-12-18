// Lógica pura del contenido: combina los datos de fábrica con los cambios del usuario y elige al azar.

/** Cambios del usuario. Solo se guarda esto: los datos de fábrica pueden mejorar sin perder nada. */
export const NO_CHANGES = { added: [], edited: {}, deleted: [] };
/** Completa lo guardado, por si falta algún campo. */
export const withDefaults = (changes) => ({ ...NO_CHANGES, ...changes });
export const hasChanges = (c) => c.added.length > 0 || c.deleted.length > 0 || Object.keys(c.edited).length > 0;

/** Texto completo de un refrán o de una palabra. */
export const fullText = (item) => item.texto ?? `${item.inicio} ${item.final}`;

/** Para comparar y buscar: sin mayúsculas, tildes ni signos. */
export const normalize = (text) => text.toLocaleLowerCase('es').normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Quita espacios sobrantes y los puntos suspensivos del corte, que ya los pone el juego. */
export const tidy = (text) => text.replace(/\s+/g, ' ').trim().replace(/^(…|\.{2,})\s*|\s*(…|\.{2,})$/g, '').trim();

/** Lista que usan los juegos: fábrica sin lo borrado, con lo editado y lo añadido. */
export function combine(base, changes) {
  const { added, edited, deleted } = withDefaults(changes);
  return [...base.filter((b) => !deleted.includes(b.id)).map((b) => ({ ...b, ...edited[b.id] })), ...added];
}
/** Elementos de fábrica que el usuario ha borrado (con sus ediciones), para poder recuperarlos. */
export function deletedItems(base, changes) {
  const { edited, deleted } = withDefaults(changes);
  return base.filter((b) => deleted.includes(b.id)).map((b) => ({ ...b, ...edited[b.id] }));
}

/** Guarda un elemento nuevo o modificado. De los de fábrica solo se anota lo que difiere. */
export function saveItem(base, changes, item) {
  const c = withDefaults(changes);
  const original = base.find((b) => b.id === item.id);
  if (!original) return { ...c, added: [...c.added.filter((a) => a.id !== item.id), item] };
  const diff = Object.fromEntries(Object.entries(item).filter(([k, v]) => v !== original[k]));
  const { [item.id]: _, ...edited } = c.edited;
  return { ...c, edited: Object.keys(diff).length ? { ...edited, [item.id]: diff } : edited };
}
/** Borra: lo añadido desaparece; lo de fábrica se anota como borrado. */
export function deleteItem(changes, id) {
  const c = withDefaults(changes);
  if (c.added.some((a) => a.id === id)) return { ...c, added: c.added.filter((a) => a.id !== id) };
  return { ...c, deleted: [...new Set([...c.deleted, id])] };
}
/** Recupera un elemento de fábrica borrado, tal como estaba. */
export function undeleteItem(changes, id) {
  const c = withDefaults(changes);
  return { ...c, deleted: c.deleted.filter((d) => d !== id) };
}
/** Devuelve un elemento editado a su texto y nivel de fábrica. */
export function restoreItem(changes, id) {
  const c = withDefaults(changes);
  const { [id]: _, ...edited } = c.edited;
  return { ...c, edited };
}

/** Otro elemento de la lista con el mismo texto, o null. */
export const findDuplicate = (list, item) =>
  list.find((x) => x.id !== item.id && normalize(fullText(x)) === normalize(fullText(item))) ?? null;

// --- Elección al azar sin repetir (la usan los dos juegos) ---

/** ¿Han salido ya todos? Entonces el siguiente obliga a reciclar. */
export const isSpent = (list, used) => list.length > 0 && list.every((x) => used.includes(x.id));

/**
 * Elige uno al azar. `used`: ids gastados. `avoid`: ids vistos hace poco; el último es el que hay en pantalla.
 * Devuelve { item, used, recycled }. `used` no incluye todavía el elegido, pero ya sale limpio si se ha reciclado.
 */
export function pick(list, used, avoid = [], rnd = Math.random) {
  const current = avoid.at(-1);
  const fresh = list.filter((x) => !used.includes(x.id));
  const options = [
    fresh.filter((x) => !avoid.includes(x.id)), // lo ideal: ni gastado ni visto hace poco
    fresh.filter((x) => x.id !== current),
    list.filter((x) => x.id !== current), // a partir de aquí se recicla
    list,
  ];
  const level = options.findIndex((o) => o.length > 0);
  if (level < 0) return { item: null, used, recycled: false };
  const recycled = level >= 2; // no queda ninguno sin gastar, salvo quizá el que hay en pantalla
  return {
    item: options[level][Math.floor(rnd() * options[level].length)],
    used: recycled ? used.filter((id) => !list.some((x) => x.id === id)) : used,
    recycled,
  };
}
