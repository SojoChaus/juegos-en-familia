// El precio justo: el coordinador prepara productos y los demás apuestan cuánto cuestan.
import {
  h, button, toast, confirmDialog, personChip, participantPicker, addPersonForm, scoreTable, loadCss,
} from '../../core/ui.js';
import { getPeople, getPerson, getTeam, getCoordinatorId, setCoordinatorId, newId, personName } from '../../core/people.js';
import { teamMeans } from '../../core/scoring.js';
import { actionBar, confirmSecret } from '../votos/guard.js';
import * as L from './logic.js';

loadCss(import.meta.url); // al cargar la app, para que el estilo también quede guardado sin conexión

// Pantalla de preparación abierta. Solo en memoria: al recargar o volver del menú no se ven los precios.
const views = new WeakMap();
const viewOf = (ctx) => {
  if (!views.has(ctx)) views.set(ctx, {});
  return views.get(ctx);
};
const count = (n) => `${n} ${n === 1 ? 'producto' : 'productos'}`;

export function mount(el, ctx) {
  const view = viewOf(ctx);
  let state = ctx.state;
  const add = (...content) => el.append(...content.flat(Infinity).filter(Boolean));
  const show = (step) => { view.step = step; ctx.render(); };
  const go = (next) => { state = next; ctx.save(state); ctx.render(); };
  const products = () => ctx.persist.get('productos', []);
  const saveProducts = (list) => ctx.persist.set('productos', list);
  const bar = (...content) => actionBar('precio-bar', content);

  if (state?.rounds.some((r) => r.shown)) {
    ctx.setFinish(() => {
      const left = L.remaining(state, products()).length;
      const warning = [
        state.phase === 'apuestas' && 'Las apuestas de este producto no se puntuarán.',
        left > 0 && `${left === 1 ? 'Queda' : 'Quedan'} ${count(left)} sin jugar.`,
        'Se sumarán los puntos al marcador general y la partida se cerrará.',
      ].filter(Boolean).join(' ');
      return { people: L.scores(state), warning };
    });
  }

  /** Única puerta a los precios: avisa antes, por si hay alguien mirando. */
  async function openList() {
    if (await confirmSecret('¿Abrir la lista de productos?', 'Se verán todos los precios. Asegúrate de que nadie más mira la pantalla.', 'Abrir la lista')) show('lista');
  }

  // --- Antes de empezar ---
  function startScreen() {
    const n = products().length;
    const prepare = (kind) => button('Preparar los productos', openList, kind);
    add(h('h2', {}, n ? `Tienes ${count(n)} en la lista` : 'Prepara los productos'),
      h('p', {}, n ? 'Elige quién juega o repasa antes la lista.' : 'Apunta productos con su precio. La lista se guarda para otras partidas.'),
      n ? [button('Elegir participantes', () => show('participantes'), 'primary'), prepare()] : prepare('primary'));
  }

  // --- Lista de productos: la ÚNICA pantalla que enseña los precios ---
  function listScreen() {
    const DRAFT = 'borrador';
    const empty = { id: null, name: '', price: '' };
    let draft = ctx.persist.get(DRAFT, empty); // lo escrito a medias no se pierde al recargar
    const save = (changes) => { draft = { ...draft, ...changes }; ctx.persist.set(DRAFT, draft); };
    const list = products();
    if (draft.id && !list.some((p) => p.id === draft.id)) draft = empty;

    const understood = h('p', { class: 'hint', 'aria-live': 'polite' });
    const explain = () => {
      const cents = L.parsePrice(draft.price);
      understood.textContent = cents === null ? 'En euros, con coma o punto: 12,50' : `Se guardará como ${L.formatPrice(cents)}`;
    };
    const name = h('input', {
      class: 'input', placeholder: 'Producto', 'aria-label': 'Producto', maxlength: 80, autocomplete: 'off', value: draft.name,
      oninput: () => save({ name: name.value }),
    });
    const price = h('input', {
      class: 'input', placeholder: 'Precio en euros', 'aria-label': 'Precio en euros', inputmode: 'decimal', maxlength: 20,
      autocomplete: 'off', value: draft.price, oninput: () => { save({ price: price.value }); explain(); },
    });
    explain();
    const submit = (e) => {
      e.preventDefault();
      const problem = L.productProblem(list, draft);
      if (problem) return toast(problem);
      const product = { id: draft.id ?? newId(), name: draft.name.trim().replace(/\s+/g, ' '), cents: L.parsePrice(draft.price) };
      const next = draft.id ? list.map((p) => (p.id === draft.id ? product : p)) : [...list, product];
      if (!saveProducts(next)) return; // sin sitio: la base avisa y no se borra lo escrito
      save(empty);
      ctx.render();
      el.querySelector('input').focus(); // para apuntar el siguiente sin tocar nada más
    };
    const remove = async (p) => {
      if (!await confirmDialog(`¿Borrar «${p.name}»?`, 'Se quitará de la lista. No se puede recuperar.', 'Borrar', 'danger')) return;
      saveProducts(products().filter((x) => x.id !== p.id));
      ctx.render();
    };
    add(
      h('h2', {}, 'Productos y precios'),
      h('p', { class: 'hint' }, 'Solo para el coordinador.'),
      h('form', { class: 'card stack', onsubmit: submit },
        h('h3', {}, draft.id ? 'Editar producto' : 'Añadir producto'), name, price, understood,
        h('button', { class: 'btn btn-plain' }, draft.id ? 'Guardar cambios' : '+ Agregar'),
        draft.id && button('Cancelar', () => { save(empty); ctx.render(); })),
      list.length > 0 && h('h3', {}, count(list.length)),
      list.map((p) => h('section', { class: 'card precio-product' },
        h('span', {}, p.name), h('strong', {}, L.formatPrice(p.cents)),
        h('div', { class: 'precio-actions' },
          button('Editar', () => { save({ id: p.id, name: p.name, price: L.formatPrice(p.cents).replace(/\s*€$/, '') }); ctx.render(); }, 'plain', { 'aria-label': `Editar ${p.name}` }),
          button('Borrar', () => remove(p), 'danger', { 'aria-label': `Borrar ${p.name}` })))),
      bar(button('Listo, ocultar los precios', () => show(null), 'primary')));
  }

  // --- Participantes, sin el coordinador ---
  function peopleScreen() {
    const coordinator = getCoordinatorId();
    if (!coordinator) {
      add(h('h2', {}, '¿Quién coordina?'),
        h('p', {}, 'Conoce los precios, así que no juega.'),
        getPeople().map((p) => button(p.name, () => { setCoordinatorId(p.id); ctx.render(); })),
        addPersonForm(() => ctx.render()));
      return;
    }
    add(h('section', { class: 'card stack' },
      h('p', {}, 'Coordina ', h('strong', {}, personName(coordinator)), ', que no juega.'),
      button('Cambiar coordinador', () => { setCoordinatorId(null); ctx.render(); })),
    participantPicker({ exclude: [coordinator], onConfirm: (ids) => { view.step = null; go(L.nextRound(L.newGame(ids), products())); } }));
  }

  // --- Apuestas ---
  const round = state?.rounds.at(-1);
  const roundTitle = () => h('p', { class: 'precio-count' }, `Producto ${state.rounds.length}`);

  function betsScreen() {
    const people = state.participants;
    const update = (changes) => { // se guarda en cada pulsación
      state = { ...state, rounds: [...state.rounds.slice(0, -1), { ...state.rounds.at(-1), ...changes }] };
      ctx.save(state);
      refresh();
    };
    const now = () => state.rounds.at(-1);
    const missingText = h('p', { 'aria-live': 'polite' });
    const progress = h('p', { class: 'hint' }); // la barra fija lleva solo la cuenta: 16 nombres la taparían
    const reveal = button('Mostrar resultado', () => {
      if (!L.canShow(now(), people)) return;
      // La etiqueta se ve en «Deshacer»: sin precio.
      ctx.commit({ ...state, phase: 'resultado', rounds: [...state.rounds.slice(0, -1), { ...now(), shown: true }] }, 'mostrar el resultado');
      ctx.render();
    }, 'primary');
    const refresh = () => {
      const missing = L.missingBets(now(), people);
      reveal.hidden = !L.canShow(now(), people);
      progress.textContent = missing.length ? `Faltan ${missing.length} de ${people.length}` : '';
      progress.hidden = missing.length === 0;
      missingText.textContent = missing.length ? `Faltan (${missing.length}): ${missing.map(personName).join(', ')}.`
        : reveal.hidden ? 'Tiene que apostar al menos una persona.' : 'Están todas las apuestas.';
    };

    const inputs = [];
    const rows = people.map((id) => {
      const note = h('small', { 'aria-live': 'polite' });
      // Enseña cómo se ha entendido: «1.234» son mil doscientos treinta y cuatro euros.
      const explain = (final) => {
        const cents = L.parsePrice(input.value);
        const wrong = cents === null && final && input.value.trim() !== '';
        note.textContent = cents !== null ? `= ${L.formatPrice(cents)}` : wrong ? 'No es un precio. Ejemplo: 12,50' : '';
        note.classList.toggle('precio-wrong', wrong);
      };
      const input = h('input', {
        class: 'input', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'next', maxlength: 20, placeholder: '¿Cuánto?',
        'aria-label': `Apuesta de ${personName(id)}`, value: round.bets[id] ?? '',
        oninput: () => { update({ bets: { ...now().bets, [id]: input.value } }); explain(false); },
        onchange: () => explain(true), // el aviso de error espera a que termine de escribir
        onkeydown: (e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          const next = inputs.slice(inputs.indexOf(input) + 1).find((x) => !x.disabled);
          if (next) next.focus(); else input.blur();
        },
      });
      inputs.push(input);
      const away = h('button', {
        type: 'button', class: 'btn btn-plain precio-away',
        onclick: () => {
          const out = now().absent.includes(id);
          update({ absent: out ? now().absent.filter((x) => x !== id) : [...now().absent, id] });
          paintAway();
        },
      }, 'Ausente');
      const paintAway = () => {
        const out = now().absent.includes(id);
        away.setAttribute('aria-pressed', String(out));
        away.setAttribute('aria-label', `${personName(id)}: ausente en esta ronda`);
        input.disabled = out;
      };
      paintAway();
      explain(true);
      return h('div', { class: 'precio-bet', style: { '--team': getTeam(getPerson(id)?.teamId)?.color ?? '#555' } },
        h('strong', {}, personName(id)), h('div', { class: 'precio-fields' }, input, away), note);
    });
    refresh();
    add(roundTitle(), h('h2', { class: 'precio-name' }, round.name),
      h('p', {}, 'Léelo en voz alta y apunta lo que dice cada persona.'), rows, missingText, bar(progress, reveal));
  }

  // --- Resultado ---
  function resultScreen() {
    const left = L.remaining(state, products()).length;
    const points = L.scores(state);
    const list = () => button('Lista de productos (solo coordinador)', openList);
    const finish = (kind) => button('Terminar el juego', () => ctx.requestFinish(), kind);
    add(roundTitle(), h('h2', { class: 'precio-name' }, round.name),
      h('p', { class: 'precio-real' }, L.formatPrice(round.cents)),
      h('ol', { class: 'card precio-ranking' }, L.rankBets(round, state.participants).map((b) =>
        h('li', { class: b.points > 0 && 'precio-top' },
          h('span', { class: 'precio-place' }, `${b.place}.º`),
          h('span', { class: 'precio-who' }, personChip(b.id),
            h('small', {}, `Dijo ${L.formatPrice(b.cents)}. `, b.exact ? '¡Lo ha clavado!' : `Diferencia: ${L.formatPrice(b.diff)}`)),
          h('strong', { class: 'precio-points' }, b.points > 0 ? `+${b.points}` : '0')))),
      round.absent.length > 0 && h('p', { class: 'hint' }, `Ausentes: ${round.absent.map(personName).join(', ')}.`),
      h('details', { class: 'card' }, h('summary', {}, 'Marcador de la partida'),
        h('div', { class: 'stack' }, scoreTable(teamMeans(points), { kind: 'teams', unit: 'Media' }), scoreTable(points))),
      left === 0 && h('p', {}, 'No quedan productos. Puedes terminar o añadir más a la lista.'),
      list(),
      left > 0 && finish(),
      bar(left > 0 ? button('Siguiente producto', () => go(L.nextRound(state, products())), 'primary') : finish('primary')));
  }

  // --- Qué se pinta ---
  if (state?.phase === 'apuestas') view.step = null; // p. ej., tras «Deshacer»: nunca la lista con el precio en juego
  if (view.step === 'lista') return listScreen();
  if (state) return state.phase === 'apuestas' ? betsScreen() : resultScreen();
  return view.step === 'participantes' && products().length > 0 ? peopleScreen() : startScreen();
}
