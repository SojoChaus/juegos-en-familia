// Única puerta de entrada al contenido: los juegos leen de aquí la lista ya combinada.
import * as store from '../../core/store.js';
import { REFRANES } from '../../data/refranes.js';
import { MIMICA } from '../../data/mimica.js';
import { combine, withDefaults } from './logic.js';

/** Datos de fábrica de cada tipo. */
export const BASE = { refranes: REFRANES, mimica: MIMICA };
export const getChanges = (kind) => withDefaults(store.get(`content:${kind}`, {}));
/** Devuelve false si no ha cabido (la base ya avisa en pantalla). */
export const setChanges = (kind, changes) => store.set(`content:${kind}`, changes);

/** Lista que se juega. `nivel` es opcional. */
export const getContent = (kind, nivel = null) =>
  combine(BASE[kind], getChanges(kind)).filter((x) => !nivel || x.nivel === nivel);
