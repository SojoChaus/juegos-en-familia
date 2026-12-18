// Pantallas comunes: personas, marcador general y copia de seguridad.
import * as store from './store.js';
import { h, button, toast, confirmDialog, dialog, segmented, addPersonForm, scoreTable } from './ui.js';
import * as P from './people.js';
import { getResults, removeResult, overall } from './scoring.js';
import { getGame } from './registry.js';

// --- Personas y equipos ---
export function peopleScreen() {
  const el = h('div', { class: 'stack' });
  const paint = () => {
    const people = P.getPeople();
    const coordinator = P.getCoordinatorId();
    const coordSelect = h('select', { class: 'input', onchange: (e) => { P.setCoordinatorId(e.target.value || null); } },
      h('option', { value: '' }, 'Sin elegir'), people.map((p) => h('option', { value: p.id }, p.name)));
    coordSelect.value = coordinator ?? '';
    el.replaceChildren(
      addPersonForm((p) => { toast(`${p.name} ya está en la lista.`); paint(); el.querySelector('input')?.focus(); }),
      people.length > 0 && h('label', { class: 'card stack' }, h('h3', {}, 'Coordinador'), coordSelect,
        h('span', { class: 'hint' }, 'Juega a todo menos a «El precio justo».')),
      ...P.getTeams().map((t) => {
        const members = people.filter((p) => p.teamId === t.id);
        return h('section', { class: 'team-group', style: { '--team': t.color } },
          h('div', { class: 'row' }, h('h3', {}, `${t.name} (${members.length})`), button('Editar', () => editTeam(t, members.length, paint))),
          members.map((p) => h('button', { type: 'button', class: 'person-row', onclick: () => editPerson(p, paint) },
            h('span', {}, p.name), h('span', { class: 'hint' }, P.LEVELS.find((l) => l.id === p.level).label, ' · Editar'))));
      }),
      button('+ Añadir equipo', async () => {
        const name = await askText('Nuevo equipo', 'Nombre del equipo', '');
        if (name) { P.addTeam(name); paint(); }
      }));
  };
  paint();
  return el;
}

async function askText(title, label, value) {
  const input = h('input', { class: 'input', value, maxlength: 30, 'aria-label': label });
  const ok = await dialog({ title, body: input, actions: [{ label: 'Guardar', value: true, kind: 'primary' }, { label: 'Cancelar', value: false }] });
  return ok ? input.value.trim() : '';
}

async function editTeam(team, size, done) {
  const input = h('input', { class: 'input', value: team.name, maxlength: 30, 'aria-label': 'Nombre del equipo' });
  const choice = await dialog({
    title: 'Editar equipo',
    body: input,
    actions: [{ label: 'Guardar', value: 'save', kind: 'primary' },
      size === 0 && { label: 'Borrar equipo', value: 'delete', kind: 'danger' },
      { label: 'Cancelar', value: null }].filter(Boolean),
  });
  if (choice === 'save' && input.value.trim()) P.renameTeam(team.id, input.value);
  if (choice === 'delete' && !P.removeTeam(team.id)) toast('Tiene que quedar al menos un equipo.');
  done();
}

async function editPerson(person, done) {
  const name = h('input', { class: 'input', value: person.name, maxlength: 30, 'aria-label': 'Nombre' });
  const team = h('select', { class: 'input', 'aria-label': 'Equipo' }, P.getTeams().map((t) => h('option', { value: t.id }, t.name)));
  team.value = person.teamId;
  let level = person.level;
  const choice = await dialog({
    title: 'Editar persona',
    body: h('div', { class: 'stack' }, name, team,
      segmented({ label: 'Nivel', options: P.LEVELS, value: level, onChange: (v) => { level = v; } })),
    actions: [{ label: 'Guardar', value: 'save', kind: 'primary' },
      { label: 'Quitar de la lista', value: 'delete', kind: 'danger' }, { label: 'Cancelar', value: null }],
  });
  if (choice === 'save') {
    const clean = name.value.trim();
    if (!clean || P.nameTaken(clean, person.id)) toast(clean ? 'Ya hay alguien con ese nombre.' : 'El nombre no puede estar vacío.');
    else P.updatePerson(person.id, { name: clean, teamId: team.value, level });
  }
  if (choice === 'delete' && await confirmDialog(`¿Quitar a ${person.name}?`, 'No saldrá en las partidas nuevas. Sus puntos se conservan en el marcador.', 'Quitar', 'danger')) {
    P.removePerson(person.id);
  }
  done();
}

// --- Marcador general ---
export function scoreboardScreen() {
  const el = h('div', { class: 'stack' });
  const paint = () => {
    const results = getResults();
    if (results.length === 0) {
      el.replaceChildren(h('p', { class: 'card' }, 'Aún no se ha terminado ninguna partida. Aquí se irán sumando los puntos de todos los días.'));
      return;
    }
    const when = (iso) => new Date(iso).toLocaleString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    el.replaceChildren(
      h('h2', {}, 'Equipos'), scoreTable(overall('teams', results), { kind: 'teams' }),
      h('h2', {}, 'Personas'), scoreTable(overall('people', results)),
      h('h2', {}, 'Partidas jugadas'),
      ...[...results].reverse().map((r) => h('details', { class: 'card' },
        h('summary', {}, `${getGame(r.gameId)?.title ?? r.gameId}, ${when(r.date)}`),
        h('div', { class: 'stack' },
          scoreTable(r.teams, { kind: 'teams', unit: r.teamsByMean ? 'Media' : 'Aciertos' }), scoreTable(r.people),
          button('Borrar esta partida del marcador', async () => {
            if (await confirmDialog('¿Borrar esta partida?', 'Sus puntos se restarán del marcador general. No se puede recuperar.', 'Borrar', 'danger')) {
              removeResult(r.id);
              paint();
            }
          }, 'danger')))));
  };
  paint();
  return el;
}

// --- Copia de seguridad y borrado ---
export function settingsScreen() {
  const file = h('input', {
    type: 'file', accept: '.json,application/json', hidden: true,
    onchange: async () => {
      const f = file.files[0];
      file.value = ''; // permite volver a elegir el mismo archivo
      if (!f) return;
      try {
        const backup = JSON.parse(await f.text());
        if (!await confirmDialog('¿Cargar esta copia?', 'Sustituirá todo lo que hay ahora en este dispositivo.', 'Cargar', 'danger')) return;
        store.importAll(backup);
        toast('Copia cargada.');
        location.hash = '#/';
      } catch (err) {
        toast(err instanceof SyntaxError ? 'El archivo no es una copia de seguridad de esta app.' : err.message);
      }
    },
  });
  return h('div', { class: 'stack' },
    h('section', { class: 'card stack' }, h('h3', {}, 'Copia de seguridad'),
      h('p', {}, 'Guarda en un archivo las personas, el marcador, las partidas a medias y tus cambios. Sirve para pasar los datos del móvil al PC.'),
      h('p', { class: 'hint' }, 'El archivo incluye las anécdotas y los precios. No lo abras si no quieres saberlos.'),
      button('Guardar copia', () => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(store.exportAll())], { type: 'application/json' }));
        h('a', { href: url, download: `juegos-en-familia-${new Date().toISOString().slice(0, 10)}.json` }).click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      }, 'primary'),
      button('Cargar una copia', () => file.click()), file),
    h('section', { class: 'card stack' }, h('h3', {}, 'Empezar de cero'),
      button('Borrar solo el marcador general', async () => {
        if (await confirmDialog('¿Borrar el marcador?', 'Se pondrá a cero. Las personas y las partidas a medias se conservan.', 'Borrar', 'danger')) {
          store.remove('results');
          toast('Marcador a cero.');
        }
      }, 'danger'),
      button('Borrar todo', async () => {
        if (await confirmDialog('¿Borrar todo?', 'Se borrarán personas, marcador, partidas, productos y cambios. No se puede recuperar.', 'Borrar todo', 'danger')) {
          store.wipe();
          location.hash = '#/';
        }
      }, 'danger')));
}
