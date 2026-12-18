// Piezas de interfaz compartidas. Todo el texto entra como texto, nunca como HTML.
import { LEVELS, getPeople, getTeams, getTeam, getPerson, personName, addPerson } from './people.js';
import { rank } from './scoring.js';

/** Crea un elemento: h('button', {class:'btn', onclick: fn}, 'Texto', otroElemento). */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') {
      for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
    } else if (['value', 'checked', 'disabled', 'selected'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

/** Botón. kind: 'primary', 'ok', 'bad', 'danger' o 'plain' (por defecto). */
export const button = (label, onclick, kind = 'plain', props = {}) =>
  h('button', { type: 'button', class: `btn btn-${kind}`, onclick, ...props }, label);

/** Carga una sola vez el style.css que está junto al módulo que llama. */
export function loadCss(moduleUrl) {
  const href = new URL('./style.css', moduleUrl).href;
  if (document.querySelector(`link[href="${href}"]`)) return;
  document.head.append(h('link', { rel: 'stylesheet', href }));
}

let toastTimer = null;
/** Aviso breve en la parte baja de la pantalla. */
export function toast(message) {
  document.querySelector('.toast')?.remove();
  clearTimeout(toastTimer);
  const el = h('div', { class: 'toast', role: 'status' }, message);
  document.body.append(el);
  toastTimer = setTimeout(() => el.remove(), 4000);
}

/** Diálogo. Devuelve una promesa con el `value` del botón pulsado, o null si se cierra. */
export function dialog({ title, body = [], actions = [{ label: 'Entendido', value: true, kind: 'primary' }] }) {
  return new Promise((resolve) => {
    // Responde en el acto: el evento «close» puede llegar tarde y perder la acción.
    const close = (value) => { el.close(); el.remove(); resolve(value); };
    const el = h('dialog', { class: 'dialog', 'aria-label': title },
      h('h2', {}, title),
      h('div', { class: 'dialog-body' }, typeof body === 'string' ? h('p', {}, body) : body),
      h('div', { class: 'stack' }, actions.map((a) => button(a.label, () => close(a.value), a.kind))));
    // Cierre con «atrás» o Escape, o al cambiar de pantalla: equivale a cancelar.
    el.addEventListener('close', () => { el.remove(); resolve(null); });
    document.body.append(el);
    el.showModal();
  });
}
export const confirmDialog = (title, body, yes = 'Sí', kind = 'primary') =>
  dialog({ title, body, actions: [{ label: yes, value: true, kind }, { label: 'Cancelar', value: false }] })
    .then(Boolean);

/** Nombre con el color de su equipo. */
export function personChip(id) {
  const team = getTeam(getPerson(id)?.teamId);
  return h('span', { class: 'chip', style: { '--team': team?.color ?? '#555' } }, personName(id));
}

/** Grupo de opciones excluyentes. options: [{id,label}] */
export function segmented({ label, options, value, onChange }) {
  const el = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': label });
  options.forEach((o) => el.append(h('button', {
    type: 'button',
    role: 'radio',
    'aria-checked': String(o.id === value),
    onclick: (e) => {
      [...el.children].forEach((b) => b.setAttribute('aria-checked', String(b === e.currentTarget)));
      onChange(o.id);
    },
  }, o.label)));
  return el;
}

/** Formulario para añadir una persona. onAdd(persona) tras crearla. */
export function addPersonForm(onAdd) {
  const name = h('input', { class: 'input', placeholder: 'Nombre', 'aria-label': 'Nombre', maxlength: 30, autocomplete: 'off' });
  const team = h('select', { class: 'input', 'aria-label': 'Equipo' },
    getTeams().map((t) => h('option', { value: t.id }, t.name)));
  // Propone el equipo con menos gente, para que queden equilibrados.
  const count = (id) => getPeople().filter((p) => p.teamId === id).length;
  team.value = [...getTeams()].sort((a, b) => count(a.id) - count(b.id))[0].id;
  let level = 'adulto';
  return h('form', {
    class: 'card stack',
    onsubmit: (e) => {
      e.preventDefault();
      const person = addPerson({ name: name.value, teamId: team.value, level });
      if (!person) return toast(name.value.trim() ? 'Ya hay alguien con ese nombre.' : 'Escribe un nombre.');
      onAdd(person);
    },
  },
  h('h3', {}, 'Añadir persona'), name, team,
  segmented({ label: 'Nivel', options: LEVELS, value: level, onChange: (v) => { level = v; } }),
  h('button', { class: 'btn btn-plain' }, '+ Agregar'));
}

/**
 * Selector de participantes, agrupado por equipos y con todos marcados de inicio.
 * onConfirm(ids). `exclude`: ids que no pueden jugar. `validate(ids)`: devuelve un texto de error o null.
 */
export function participantPicker({ exclude = [], min = 2, confirmLabel = 'Comenzar', validate, onConfirm }) {
  const el = h('div', { class: 'stack' });
  const off = new Set(); // desmarcados
  const paint = () => {
    const people = getPeople().filter((p) => !exclude.includes(p.id));
    const chosen = () => people.filter((p) => !off.has(p.id)).map((p) => p.id);
    const count = h('p', { class: 'hint' });
    const update = () => { count.textContent = `Participan ${chosen().length} de ${people.length}`; };
    update();
    const groups = getTeams().map((t) => {
      const members = people.filter((p) => p.teamId === t.id);
      return members.length > 0 && h('fieldset', { class: 'team-group', style: { '--team': t.color } },
        h('legend', {}, t.name),
        members.map((p) => h('label', { class: 'check' },
          h('input', {
            type: 'checkbox',
            checked: !off.has(p.id),
            onchange: (e) => { if (e.target.checked) off.delete(p.id); else off.add(p.id); update(); },
          }), p.name)));
    });
    el.replaceChildren(
      h('h2', {}, '¿Quién juega?'), count, ...groups.filter(Boolean),
      button(confirmLabel, () => {
        const ids = chosen();
        const error = ids.length < min ? `Hacen falta al menos ${min} participantes.` : validate?.(ids);
        if (error) toast(error); else onConfirm(ids);
      }, 'primary'),
      addPersonForm(paint));
  };
  paint();
  return el;
}

const fmt = (n) => n.toLocaleString('es-ES', { maximumFractionDigits: 2 });
/** Tabla de puntos ordenada. entries: [{id,points,award?}]. kind: 'people' o 'teams'. */
export function scoreTable(entries, { kind = 'people', unit = 'Puntos' } = {}) {
  const hasAward = entries.some((e) => e.award !== undefined);
  const teamChip = (id) => h('span', { class: 'chip', style: { '--team': getTeam(id)?.color ?? '#555' } },
    getTeam(id)?.name ?? 'Equipo borrado');
  return h('table', { class: 'score' },
    h('thead', {}, h('tr', {},
      h('th', {}, 'N.º'), h('th', {}, kind === 'teams' ? 'Equipo' : 'Persona'),
      h('th', { class: 'num' }, unit), hasAward && h('th', { class: 'num' }, 'General'))),
    h('tbody', {}, rank(entries).map((e) => h('tr', { class: `place-${e.place}` },
      h('td', {}, `${e.place}.º`),
      h('td', {}, kind === 'teams' ? teamChip(e.id) : personChip(e.id)),
      h('td', { class: 'num' }, fmt(e.points)),
      hasAward && h('td', { class: 'num' }, `+${e.award}`)))));
}
