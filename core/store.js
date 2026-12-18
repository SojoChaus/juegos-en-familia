// Guardado en el dispositivo. Todo lleva el mismo prefijo para poder exportarlo o borrarlo junto.
const PREFIX = 'jf:v1:';

// En las pruebas con Node no hay localStorage: se usa un almacén en memoria equivalente.
function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
}
const inBrowser = typeof window !== 'undefined';
const storage = inBrowser ? window.localStorage : memoryStorage();

/** Lee un valor; si no existe o está dañado, devuelve el valor por defecto. */
export function get(key, def = null) {
  const raw = storage.getItem(PREFIX + key);
  if (raw === null) return def;
  try { return JSON.parse(raw); } catch { return def; }
}

/** Guarda un valor. Devuelve false si no cabe, y avisa a la interfaz. */
export function set(key, value) {
  try {
    storage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.error('No se ha podido guardar', key, err);
    if (inBrowser) window.dispatchEvent(new CustomEvent('jf:save-error'));
    return false;
  }
}

export function remove(key) { storage.removeItem(PREFIX + key); }

/** Claves propias, sin el prefijo. */
export function keys() {
  const out = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k?.startsWith(PREFIX)) out.push(k.slice(PREFIX.length));
  }
  return out;
}

/** Copia de seguridad de todos los datos. */
export function exportAll() {
  return {
    app: 'juegos-en-familia',
    version: 1,
    date: new Date().toISOString(),
    data: Object.fromEntries(keys().map((k) => [k, get(k)])),
  };
}

/** Sustituye todos los datos por los de una copia. Valida antes de borrar nada. */
export function importAll(backup) {
  if (backup?.app !== 'juegos-en-familia' || backup.version !== 1
    || typeof backup.data !== 'object' || backup.data === null || Array.isArray(backup.data)) {
    throw new Error('El archivo no es una copia de seguridad de esta app.');
  }
  const previous = exportAll().data;
  wipe();
  const ok = Object.entries(backup.data).every(([k, v]) => set(k, v));
  if (!ok) { // no ha cabido: se deja todo como estaba
    wipe();
    Object.entries(previous).forEach(([k, v]) => set(k, v));
    throw new Error('La copia no cabe en este dispositivo.');
  }
}

export function wipe() { keys().forEach(remove); }
