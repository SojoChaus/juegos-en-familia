// Pruebas del contenido: combinación con los cambios del usuario y calidad de los datos de fábrica.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as store from '../core/store.js';
import { combine, saveItem, deleteItem, undeleteItem, restoreItem, deletedItems, findDuplicate, hasChanges, normalize, tidy, fullText, withDefaults } from '../games/contenido/logic.js';
import { getContent, setChanges } from '../games/contenido/source.js';
import { REFRANES } from '../data/refranes.js';
import { MIMICA } from '../data/mimica.js';

const base = [{ id: '1', texto: 'uno', nivel: 'facil' }, { id: '2', texto: 'dos', nivel: 'medio' }];

test('editar guarda solo lo que cambia, y las mejoras de fábrica siguen llegando', () => {
  const c = saveItem(base, {}, { ...base[0], texto: 'UNO' });
  assert.deepEqual(c.edited, { 1: { texto: 'UNO' } });
  const improved = [{ ...base[0], nivel: 'medio' }, base[1], { id: '3', texto: 'tres', nivel: 'facil' }];
  assert.deepEqual(combine(improved, c).map((x) => [x.texto, x.nivel]), [['UNO', 'medio'], ['dos', 'medio'], ['tres', 'facil']]);
});

test('volver a escribir el texto de fábrica elimina el cambio', () => {
  const c = saveItem(base, saveItem(base, {}, { ...base[0], texto: 'X' }), base[0]);
  assert.ok(!hasChanges(c));
});

test('borrar, recuperar y restaurar', () => {
  let c = saveItem(base, {}, { ...base[0], texto: 'X' });
  c = deleteItem(c, '1');
  assert.deepEqual(combine(base, c).map((x) => x.id), ['2']);
  assert.deepEqual(deletedItems(base, c).map((x) => x.texto), ['X']);
  c = undeleteItem(c, '1');
  assert.equal(combine(base, c)[0].texto, 'X'); // conserva la edición
  assert.deepEqual(combine(base, restoreItem(c, '1')), base);
});

test('añadir, editar lo añadido y borrarlo', () => {
  const mine = { id: 'u-1', texto: 'mía', nivel: 'facil' };
  let c = saveItem(base, {}, mine);
  c = saveItem(base, c, { ...mine, texto: 'nueva' });
  assert.deepEqual(combine(base, c).map((x) => x.texto), ['uno', 'dos', 'nueva']);
  c = deleteItem(c, 'u-1');
  assert.ok(!hasChanges(c)); // no queda como borrado de fábrica
});

test('los cambios sobre elementos que ya no existen no molestan', () => {
  const c = withDefaults({ edited: { zz: { texto: 'x' } }, deleted: ['yy'] });
  assert.deepEqual(combine(base, c), base);
  assert.deepEqual(deletedItems(base, c), []);
});

test('los juegos leen la lista combinada, por nivel', () => {
  store.wipe();
  const total = getContent('mimica', 'facil').length;
  setChanges('mimica', saveItem(MIMICA, {}, { id: 'u-9', texto: 'zambomba', nivel: 'facil' }));
  assert.equal(getContent('mimica', 'facil').length, total + 1);
  assert.equal(getContent('refranes').length, REFRANES.length);
  store.wipe();
});

test('duplicados y limpieza del texto', () => {
  assert.equal(findDuplicate(base, { id: 'n', texto: ' ¡Únó! ' })?.id, '1');
  assert.equal(findDuplicate(base, base[0]), null); // no se compara consigo mismo
  assert.equal(tidy('  …que   mal acompañado... '), 'que mal acompañado');
  assert.equal(normalize('¡Qué  Árbol!'), 'que arbol');
});

// --- Calidad de los datos de fábrica ---
const unique = (list) => assert.deepEqual(list.filter((x, i) => list.indexOf(x) !== i), []);
const count = (list, nivel) => list.filter((x) => x.nivel === nivel).length;
const STOP = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'de', 'del', 'que', 'y', 'a', 'al', 'en', 'no', 'se', 'es', 'lo', 'su', 'con', 'por', 'quien', 'mas', 'vale', 'cada', 'donde', 'cuando', 'ni', 'o', 'te', 'le', 'hay']);
const words = (t) => new Set(normalize(t).split(' ').filter((w) => !STOP.has(w)));

test('refranes: mínimos, niveles, ids y textos únicos', () => {
  for (const n of ['nino', 'joven', 'adulto']) assert.ok(count(REFRANES, n) >= 60, n);
  assert.ok(REFRANES.every((r) => ['nino', 'joven', 'adulto'].includes(r.nivel)));
  unique(REFRANES.map((r) => r.id));
  unique(REFRANES.map((r) => normalize(fullText(r))));
  unique(REFRANES.map((r) => normalize(r.final))); // solo se ve el final: no puede ser ambiguo
});

test('refranes: sin casi duplicados entre niveles', () => {
  // Pares revisados a mano: comparten palabras, pero son refranes distintos.
  const reviewed = new Set([
    'Más vale tarde que nunca / Nunca es tarde si la dicha es buena',
    'Donde caben dos, caben tres / No hay dos sin tres',
    'No hay mal que por bien no venga / Bien vengas, mal, si vienes solo',
    'De noche todos los gatos son pardos / No son todos los que están ni están todos los que son',
    'Al pan, pan, y al vino, vino / Con pan y vino se anda el camino',
    'Cree el ladrón que todos son de su condición / No son todos los que están ni están todos los que son',
  ]);
  const close = [];
  REFRANES.forEach((a, i) => REFRANES.slice(i + 1).forEach((b) => {
    const [x, y] = [words(fullText(a)), words(fullText(b))];
    const common = [...x].filter((w) => y.has(w)).length;
    const pair = `${fullText(a)} / ${fullText(b)}`;
    if (common / Math.min(x.size, y.size) > 0.6 && !reviewed.has(pair)) close.push(pair);
  }));
  assert.deepEqual(close, []);
});

test('refranes: corte y puntuación correctos', () => {
  for (const r of REFRANES) {
    const t = fullText(r);
    assert.equal(tidy(r.inicio), r.inicio, t);
    assert.equal(tidy(r.final), r.final, t);
    assert.doesNotMatch(t, /\s[,;.:]|\s{2}|[.…]$|,,/, t);
    assert.match(r.inicio, /^\p{Lu}/u, t); // empieza en mayúscula
    assert.match(r.final, /^(\p{Ll}|Dios|Salamanca)/u, t); // sigue en minúscula, salvo nombres propios
    assert.ok(!normalize(r.final).includes(normalize(r.inicio)), t); // el final no desvela el inicio
  }
});

test('mímica: mínimos, niveles, ids y textos únicos', () => {
  for (const n of ['facil', 'medio']) assert.ok(count(MIMICA, n) >= 200, n);
  assert.ok(MIMICA.every((m) => ['facil', 'medio'].includes(m.nivel) && m.categoria && tidy(m.texto) === m.texto));
  unique(MIMICA.map((m) => m.id));
  unique(MIMICA.map((m) => normalize(m.texto)));
});

test('mímica: sin gestos casi repetidos dentro de un nivel', () => {
  // Revisados a mano: comparten palabra, pero se representan de otra manera.
  const reviewed = new Set(['león / El rey león', 'rey / El rey león', 'rey / los Reyes Magos', 'mago / los Reyes Magos', 'saltar / saltar a la comba']);
  const light = new Set([...STOP, 'hacer', 'tener', 'los']);
  const key = (t) => normalize(t).split(' ').filter((w) => !light.has(w)).map((w) => w.replace(/e?s$/, '')); // singular aproximado
  const close = [];
  for (const a of MIMICA) for (const b of MIMICA) {
    if (a === b || a.nivel !== b.nivel) continue;
    const [x, y] = [key(a.texto), key(b.texto)];
    const pair = `${a.texto} / ${b.texto}`;
    if (x.length > 0 && x.every((w) => y.includes(w)) && !reviewed.has(pair)) close.push(pair);
  }
  assert.deepEqual(close, []);
});

test('están los ejemplos del usuario con su nivel', () => {
  const has = (list, nivel, texts) => texts.forEach((t) => assert.equal(list.find((x) => fullText(x) === t)?.nivel, nivel, t));
  has(REFRANES, 'nino', ['Más vale estar solo que mal acompañado', 'De tal palo, tal astilla', 'Cada oveja con su pareja']);
  has(REFRANES, 'joven', ['A lo hecho, pecho', 'Tira la piedra y esconde la mano', 'A palabras necias, oídos sordos']);
  has(REFRANES, 'adulto', ['Crea fama y acuéstate a dormir', 'Hombre precavido vale por dos', 'En la variedad está el gusto']);
  has(MIMICA, 'facil', ['pintor', 'El rey león', 'dormir', 'saltar']);
  has(MIMICA, 'medio', ['exprimir un limón', 'escurrir un trapo', 'voltear una tortilla', 'informático', 'Aladdín']);
});
