// Pantalla para buscar, añadir, editar, borrar y restaurar refranes y palabras de mímica.
import { h, button, confirmDialog, dialog, loadCss, segmented, toast } from '../../core/ui.js';
import { LEVELS, newId } from '../../core/people.js';
import { BASE, getChanges, setChanges } from './source.js';
import { NO_CHANGES, combine, deleteItem, deletedItems, findDuplicate, fullText, hasChanges, normalize, restoreItem, saveItem, tidy, undeleteItem } from './logic.js';

const KINDS = {
  refranes: {
    tab: 'Refranes', one: 'refrán', many: 'refranes', levels: LEVELS, defaultLevel: 'adulto',
    fields: [
      { key: 'inicio', label: 'Cómo empieza (hay que adivinarlo)', placeholder: 'De tal palo,' },
      { key: 'final', label: 'Cómo acaba (es lo que se ve)', placeholder: 'tal astilla' },
    ],
  },
  mimica: {
    tab: 'Mímica', one: 'palabra', many: 'palabras', levels: [{ id: 'facil', label: 'Fácil' }, { id: 'medio', label: 'Medio' }], defaultLevel: 'facil',
    fields: [{ key: 'texto', label: 'Palabra o título', placeholder: 'abrir un paraguas' }],
  },
};

loadCss(import.meta.url); // al arrancar, para que también quede guardado para jugar sin internet

export function mount(el) {
  let kind = 'refranes';
  let level = 'todos';
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Buscar', 'aria-label': 'Buscar', autocomplete: 'off', oninput: () => paint() });
  const top = h('div', { class: 'stack' });
  const list = h('div', { class: 'stack' }); // lo único que se repinta al buscar: el cuadro no pierde el foco
  const levelLabel = (id) => KINDS[kind].levels.find((l) => l.id === id)?.label ?? id;

  /** Guarda los cambios y repinta. Si no ha cabido, la base ya ha avisado. */
  const apply = (changes, message) => { if (setChanges(kind, changes)) toast(message); paint(); };

  function paintTop() {
    const k = KINDS[kind];
    top.replaceChildren(
      segmented({ label: 'Nivel', options: [{ id: 'todos', label: 'Todos' }, ...k.levels], value: level, onChange: (v) => { level = v; paint(); } }),
      button(`+ Añadir ${k.one}`, () => edit(null), 'primary'));
  }

  function paint() {
    const k = KINDS[kind];
    const changes = getChanges(kind);
    const query = normalize(search.value);
    const matches = (x) => (level === 'todos' || x.nivel === level) && normalize(fullText(x)).includes(query);
    const items = combine(BASE[kind], changes).filter(matches).reverse(); // lo añadido, arriba
    const gone = deletedItems(BASE[kind], changes).filter(matches);
    const mark = (x) => (changes.edited[x.id] ? ' · Cambiado' : changes.added.some((a) => a.id === x.id) ? ' · Añadido' : '');
    const wasOpen = list.querySelector('details')?.open ?? false;
    list.replaceChildren(
      h('p', { class: 'hint', role: 'status' }, items.length === 0 ? `No hay ${k.many} que coincidan.`
        : `${items.length} ${items.length === 1 ? k.one : k.many}. Toca para cambiar o borrar.`),
      items.length > 0 ? h('section', { class: 'card contenido-list' }, items.map((x) =>
        h('button', { type: 'button', class: 'person-row', onclick: () => edit(x) },
          h('span', {}, fullText(x)), h('span', { class: 'hint contenido-tag' }, levelLabel(x.nivel) + mark(x))))) : '',
      gone.length > 0 ? h('details', { class: 'card', open: wasOpen }, h('summary', {}, `Borrados (${gone.length})`),
        gone.map((x) => h('div', { class: 'person-row contenido-gone' }, h('span', {}, fullText(x)),
          button('Recuperar', () => apply(undeleteItem(getChanges(kind), x.id), 'Recuperado.'))))) : '',
      hasChanges(changes) ? button(`Restaurar todo: ${k.many}`, async () => {
        if (await confirmDialog('¿Restaurar todo?', `Se perderán los cambios que has hecho en ${k.tab.toLowerCase()}: lo añadido, lo editado y lo borrado. No se puede recuperar.`, 'Restaurar', 'danger')) {
          apply(NO_CHANGES, 'Todo vuelve a estar como al principio.');
        }
      }, 'danger') : '');
  }

  /** Diálogo para añadir (item null) o editar. Si hay un error, se reabre sin perder lo escrito. */
  async function edit(item) {
    const k = KINDS[kind];
    const isBase = BASE[kind].some((b) => b.id === item?.id);
    let nivel = item?.nivel ?? (level === 'todos' ? k.defaultLevel : level);
    const inputs = k.fields.map((f) => h('textarea', { class: 'input contenido-field', rows: 2, maxlength: 120, value: item?.[f.key] ?? '', placeholder: `Ej.: ${f.placeholder}` }));
    const error = h('p', { class: 'contenido-error', role: 'alert', hidden: true });
    const body = h('div', { class: 'stack' },
      k.fields.map((f, i) => h('label', { class: 'stack' }, f.label, inputs[i])),
      segmented({ label: 'Nivel', options: k.levels, value: nivel, onChange: (v) => { nivel = v; } }), error);
    for (;;) {
      const choice = await dialog({
        title: item ? `Cambiar ${k.one}` : `Añadir ${k.one}`,
        body,
        actions: [{ label: 'Guardar', value: 'save', kind: 'primary' },
          getChanges(kind).edited[item?.id] && { label: 'Volver al original', value: 'restore' },
          item && { label: 'Borrar', value: 'delete', kind: 'danger' },
          { label: 'Cancelar', value: null }].filter(Boolean),
      });
      if (!choice) return;
      const changes = getChanges(kind);
      if (choice === 'restore') return apply(restoreItem(changes, item.id), 'Vuelve a estar como al principio.');
      if (choice === 'delete') {
        // Lo de fábrica se puede recuperar; lo añadido por el usuario, no: se confirma.
        if (!isBase && !await confirmDialog('¿Borrar?', `«${fullText(item)}» lo añadiste tú. No se puede recuperar.`, 'Borrar', 'danger')) return;
        return apply(deleteItem(changes, item.id), isBase ? 'Borrado. Puedes recuperarlo abajo, en «Borrados».' : 'Borrado.');
      }
      const next = { ...(item ?? { id: `u-${newId()}` }), nivel }; // prefijo propio: no choca con los de fábrica
      k.fields.forEach((f, i) => { next[f.key] = tidy(inputs[i].value); });
      const twin = findDuplicate(combine(BASE[kind], changes), next);
      const problem = k.fields.some((f) => !next[f.key]) ? 'Falta texto por escribir.'
        : twin ? `Ya está en la lista, en el nivel ${levelLabel(twin.nivel).toLowerCase()}.` : null;
      if (!problem) return apply(saveItem(BASE[kind], changes, next), 'Guardado.');
      error.textContent = problem;
      error.hidden = false;
    }
  }

  el.append(
    segmented({
      label: 'Qué quieres ver',
      options: Object.entries(KINDS).map(([id, k]) => ({ id, label: k.tab })),
      value: kind,
      onChange: (v) => { kind = v; level = 'todos'; paintTop(); paint(); },
    }), top, search, list);
  paintTop();
  paint();
}
