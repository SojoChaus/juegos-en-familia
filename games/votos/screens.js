// Pantallas que comparten «anécdota» y «2 verdades, 1 mentira»: lista, escritura, tandas y votación.
// Cada juego aporta solo lo suyo en `game` (ver games/anecdota/index.js).
import * as store from '../../core/store.js';
import {
  h, button, toast, confirmDialog, personChip, participantPicker, addPersonForm, scoreTable, loadCss,
} from '../../core/ui.js';
import { getPeople, getPerson, getTeam, getTeams, personName } from '../../core/people.js';
import { teamMeans } from '../../core/scoring.js';
import { dictationButton, dictationSupported } from '../../core/dictation.js';
import { actionBar, confirmSecret } from './guard.js';
import * as V from './logic.js';

loadCss(import.meta.url); // al cargar la app, para que el estilo también quede guardado sin conexión

/*
 * Lo que solo vive en memoria: quién está escribiendo. `ctx` es nuevo cada vez que se entra en la
 * partida, así que al recargar o al volver desde el menú se sale siempre a la lista, sin textos.
 */
const views = new WeakMap();
const viewOf = (ctx) => {
  if (!views.has(ctx)) views.set(ctx, {});
  return views.get(ctx);
};

// --- Piezas sueltas ---
/** «1 persona» o «3 personas». */
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const names = (ids) => ids.map(personName).join(', ');
const teamColor = (id) => ({ '--team': getTeam(getPerson(id)?.teamId)?.color ?? '#555' });
const bar = (...content) => actionBar('votos-bar', content);
const chips = (ids) => h('div', { class: 'votos-chips' }, ids.map(personChip));

/** Cuadro de texto con su dictado. Devuelve { el, stop }. `onText` se llama en cada pulsación. */
export function writeBox({ label, value, small = false, onText }) {
  const area = h('textarea', {
    class: `input${small ? ' votos-small' : ''}`, value, 'aria-label': label, autocomplete: 'off', lang: 'es',
    oninput: () => onText(area.value),
  });
  const dictation = dictationButton(area);
  return { el: h('div', { class: 'stack' }, area, dictation.el), dictationEl: dictation.el, stop: dictation.stop };
}

/** Monta el juego. Se ejecuta en cada `ctx.render()`. */
export function mountVotos(el, ctx, game) {
  const BOOK = 'cuaderno';
  const view = viewOf(ctx);
  let state = ctx.state;
  /** Añade a la pantalla, saltando los huecos (`condición && elemento`). */
  const add = (...content) => el.append(...content.flat(Infinity).filter(Boolean));

  // Guardado del estado (se puede deshacer) y del cuaderno de textos (no se deshace nunca).
  const update = (next) => { state = next; ctx.save(state); };
  const go = (next) => { update(next); ctx.render(); };
  let book = null;
  const saveBook = () => ctx.persist.set(BOOK, book);

  // Una sola limpieza, en este orden: primero se vuelca lo dictado; después, si la partida ya no
  // existe (terminada o borrada), se borran los textos, que no deben sobrevivirla.
  const stops = [];
  ctx.onCleanup(() => {
    stops.forEach((stop) => stop());
    if (!store.get(`game:${game.id}`)) store.remove(`data:${game.id}:${BOOK}`);
  });

  // --- Partida nueva ---
  if (!state) {
    add(participantPicker({
      confirmLabel: 'Empezar a escribir',
      onConfirm: (ids) => {
        const fresh = V.newGame();
        book = V.newBook(fresh.id, ids); // antes el cuaderno que la partida: nunca hay partida sin él
        saveBook();
        go(fresh);
      },
    }));
    return;
  }

  book = ctx.persist.get(BOOK);
  if (book?.game !== state.id) { // datos dañados: se sigue con lo que haya, sin bloquear la app
    book = V.newBook(state.id, [...new Set(state.rounds.flatMap((r) => [r.author, ...Object.keys(r.votes)]))]);
  }
  const people = book.participants;
  const round = V.currentRound(state);
  const entry = round && (book.entries[round.author] ?? game.emptyEntry());

  // --- Terminar: solo cifras, ningún nombre ni pista ---
  const counts = V.finishCounts(state, book);
  if (counts.scored) {
    ctx.setFinish(() => {
      const c = V.finishCounts(state, book); // en el momento de pulsar, no al pintar
      const warning = [
        c.open && 'La votación que está a medias no se puntuará.',
        c.pending > 0 && game.text.pendingWarning(c.pending),
        c.unwritten > 0 && `${plural(c.unwritten, 'persona no ha', 'personas no han')} terminado de escribir.`,
        'Se sumarán los puntos al marcador general y la partida se cerrará.',
      ].filter(Boolean).join(' ');
      return { people: V.scores(state, people), warning };
    });
  }

  const startTanda = () => go(V.startTanda(state, book, ctx.settings.tanda, game.roundExtras));
  const tandaSize = Math.min(ctx.settings.tanda, counts.pending);

  // --- Lista: quién ha escrito y quién falta ---
  const STATUS = { jugada: '✓ Ya jugada', escrita: '✓ Escrita', medias: 'A medias', falta: 'Falta' };
  const statusOf = (id) => V.entryStatus(state, book, id, game.hasText);

  async function openEntry(id) {
    const status = statusOf(id);
    const name = personName(id);
    if (status === 'jugada') return toast('Ya se ha jugado: no se puede cambiar.');
    const body = status === 'falta'
      ? `Solo ${name} debe mirar la pantalla mientras escribe.`
      : `Se va a ver lo que ya ha escrito ${name}. Sigue solo si el móvil lo tiene ${name}.`;
    if (!await confirmSecret(`Pásale el móvil a ${name}`, body, `Ya lo tiene ${name}`)) return;
    view.writing = id;
    ctx.render();
  }

  async function startFromList() {
    if (counts.unwritten > 0 && !await confirmDialog('¿Empezar la tanda?',
      `Todavía ${counts.unwritten === 1 ? 'falta 1 persona' : `faltan ${counts.unwritten} personas`} por escribir. Podrán hacerlo entre tanda y tanda.`,
      'Empezar')) return;
    startTanda();
  }

  function listScreen() {
    const written = people.length - counts.unwritten;
    add(
      h('h2', {}, '¿Quién ha escrito?'),
      h('p', {}, `Han terminado ${written} de ${people.length}. Toca un nombre y pásale el móvil.`),
      counts.pending > 0 && button(`Jugar una tanda de ${tandaSize}`, startFromList, 'primary'),
      getTeams().map((t) => {
        const members = people.filter((id) => getPerson(id)?.teamId === t.id);
        return members.length > 0 && h('section', { class: 'team-group', style: { '--team': t.color } },
          h('h3', {}, t.name),
          members.map((id) => {
            const status = statusOf(id);
            return h('button', { type: 'button', class: 'person-row', onclick: () => openEntry(id) },
              h('span', {}, personName(id)), h('span', { class: `votos-status votos-${status}` }, STATUS[status]));
          }));
      }),
      button('+ Añadir participantes', () => { view.adding = true; ctx.render(); }),
      counts.scored && button('Ver el marcador de la partida', () => go({ ...state, phase: 'fin' })));
  }

  // --- Participantes que llegan tarde ---
  function addScreen() {
    const join = (id) => {
      book = { ...book, participants: [...book.participants, id] };
      saveBook();
      toast(`${personName(id)} ya participa.`);
      ctx.render();
    };
    const out = getPeople().filter((p) => !people.includes(p.id));
    add(h('h2', {}, 'Añadir participantes'),
      out.length > 0 ? h('p', {}, 'Toca a quien se incorpora.') : h('p', {}, 'Todas las personas apuntadas ya participan.'),
      h('div', { class: 'votos-grid' }, out.map((p) =>
        button(`+ ${p.name}`, () => join(p.id), 'plain', { class: 'votos-person', style: teamColor(p.id) }))),
      addPersonForm((p) => join(p.id)),
      bar(button('Listo', () => { view.adding = false; ctx.render(); }, 'primary')));
  }

  // --- Escritura en secreto ---
  function writeScreen(id) {
    let mine = book.entries[id] ?? game.emptyEntry();
    // Se guarda en cada pulsación. Al cambiar algo deja de estar finalizado hasta volver a pulsar «Finalizar».
    const change = (changes) => {
      mine = { ...mine, ...changes, done: false };
      book = { ...book, entries: { ...book.entries, [id]: mine } };
      saveBook();
    };
    const { boxes, content } = game.editor(mine, change, () => mine);
    boxes.forEach((box) => {
      stops.push(box.stop);
      // Un solo micrófono: al tocar un dictado se paran los demás, antes de que arranque este.
      box.dictationEl.addEventListener('click', () => boxes.forEach((b) => b !== box && b.stop()), true);
    });
    // Al recargar o cerrar no se ejecutan las limpiezas: se vuelca aquí la frase que se esté dictando.
    const flush = () => boxes.forEach((box) => box.stop());
    window.addEventListener('pagehide', flush);
    stops.push(() => window.removeEventListener('pagehide', flush));
    const finish = () => {
      flush(); // primero se vuelca lo que se esté dictando
      const problem = game.problem(mine);
      if (problem) return toast(problem);
      mine = { ...mine, done: true };
      book = { ...book, entries: { ...book.entries, [id]: mine } };
      if (!saveBook()) return; // sin sitio: la base ya avisa y el texto sigue en pantalla
      view.writing = null;
      toast('Guardado. Ya puedes devolver el móvil.');
      ctx.render();
    };
    add(
      h('h2', {}, `Escribe ${personName(id)}`),
      h('p', {}, game.text.writeHelp),
      dictationSupported() && h('p', { class: 'votos-warning' }, '🎤 Si vas a dictar, vete antes a otra habitación para que nadie te oiga.'),
      ...content,
      h('p', { class: 'hint' }, 'Se guarda solo mientras escribes.'),
      button('Finalizar', finish, 'primary'),
      button('Seguir en otro momento', () => { view.writing = null; ctx.render(); }));
  }

  // --- Ronda ---
  const roundTitle = () => h('p', { class: 'votos-count' },
    `${game.text.item} ${V.roundInTanda(state)} de ${state.tanda.size}`);

  function readScreen() {
    add(roundTitle(), h('h2', {}, game.text.readTitle), game.reading(entry, round),
      h('p', {}, 'A la de tres, todos señalan a la vez. El autor también señala a alguien, para disimular.'),
      bar(button('Apuntar los votos', () => go({ ...state, phase: 'votar' }), 'primary')));
  }

  /**
   * Votación: se toca lo elegido y después, de una vez, a todos los que lo han votado.
   * targets: [{id, label, color?}]; key: dónde se guardan los votos en la ronda.
   */
  function voteScreen({ key, targets, voters, title, pickTitle, reveal }) {
    const votes = () => V.currentRound(state)[key];
    const label = (id) => targets.find((t) => t.id === id)?.short ?? '';
    const missing = () => V.missingVoters(votes(), voters);
    const missingText = (ids) => (ids.length === 0 ? 'Han votado todos.' : `Faltan por votar (${ids.length}): ${names(ids)}.`);

    const missingCount = (ids) => (ids.length === 0 ? 'Han votado todos.' : `Han votado ${voters.length - ids.length} de ${voters.length}.`);

    const open = targets.find((t) => t.id === state.open);
    if (open) { // quién ha votado esto
      const can = voters.filter((id) => id !== open.id); // nadie se señala a sí mismo
      const count = h('p', { class: 'hint', 'aria-live': 'polite' });
      const grid = h('div', { class: 'votos-grid' });
      const paint = () => {
        const mine = V.votersOf(votes(), open.id).length;
        count.textContent = `${plural(mine, 'voto', 'votos')}. ${missingCount(missing())}`;
        grid.replaceChildren(...can.map((id) => {
          const current = votes()[id];
          const on = current === open.id;
          return h('button', {
            type: 'button', class: 'votos-person', style: teamColor(id), 'aria-pressed': String(on),
            onclick: () => {
              update(V.updateRound(state, { [key]: V.toggleVote(votes(), id, open.id) })); // se guarda en cada toque
              paint();
              grid.children[can.indexOf(id)].focus({ preventScroll: true });
            },
          }, h('strong', {}, `${on ? '✓ ' : ''}${personName(id)}`),
          !on && current !== undefined && h('small', {}, `ahora: ${label(current)}`));
        }));
        rest.hidden = !missing().some((id) => can.includes(id));
      };
      const rest = button('Marcar a todos los que faltan', () => {
        const all = { ...votes() };
        missing().filter((id) => can.includes(id)).forEach((id) => { all[id] = open.id; });
        update(V.updateRound(state, { [key]: all }));
        paint();
      });
      paint();
      add(roundTitle(), h('h2', {}, pickTitle(open)), count, grid, rest,
        bar(button('Listo', () => go({ ...state, open: null }), 'primary')));
      return;
    }

    const left = missing();
    const ask = async () => {
      // Se nombra a todos los que faltan por igual: no se distingue si alguno es el autor.
      if (left.length > 0 && !await confirmDialog('¿Seguir sin todos los votos?',
        `${missingText(left)} Quien no vota no cuenta.`, 'Seguir')) return;
      reveal.run();
    };
    add(roundTitle(), h('h2', {}, title),
      h('p', {}, 'Toca una opción y marca a quienes la han elegido.'),
      h('div', { class: targets.some((t) => t.wide) ? 'stack' : 'votos-grid' }, targets.map((t) => {
        const who = V.votersOf(votes(), t.id);
        return h('button', {
          type: 'button', class: 'votos-person', style: { '--team': t.color ?? 'var(--game)' },
          onclick: () => go({ ...state, open: t.id }),
        }, h('strong', {}, t.label), who.length > 0 && h('small', {}, h('b', {}, plural(who.length, 'voto', 'votos')), `: ${names(who)}`));
      })),
      left.length > 0 && h('p', {}, missingText(left)), // los nombres, fuera de la barra fija: con 17 personas la taparía
      key === 'votes' && h('details', { class: 'card' }, h('summary', {}, 'Volver a leer'), game.reading(entry, round)),
      bar(h('p', { class: 'hint' }, missingCount(left)), button(reveal.label, ask, 'primary')));
  }

  const authorVote = () => voteScreen({
    key: 'votes',
    title: '¿A quién señalan?',
    pickTitle: (t) => `¿Quién señala a ${t.label}?`,
    targets: people.map((id) => ({ id, label: personName(id), short: personName(id), color: teamColor(id)['--team'] })),
    voters: people,
    reveal: {
      label: 'Mostrar autor',
      run: () => { // la etiqueta de deshacer se ve en pantalla: sin nombres
        ctx.commit(V.updateRound({ ...state, phase: 'autor' }, { authorShown: true }), 'mostrar el autor');
        ctx.render();
      },
    },
  });

  const lieVote = () => voteScreen({
    key: 'lieVotes',
    title: '¿Cuál es la mentira?',
    pickTitle: (t) => `¿Quién vota la frase ${t.id + 1}?`,
    targets: game.lie.phrases(entry, round).map((text, i) => ({ id: i, label: `${i + 1}. ${text}`, short: `frase ${i + 1}`, wide: true })),
    voters: people.filter((id) => id !== round.author), // el autor ya es público y no vota
    reveal: {
      label: 'Mostrar la mentira',
      run: () => {
        ctx.commit(V.updateRound({ ...state, phase: 'mentira' }, { lieShown: true, lie: game.lie.position(entry, round) }), 'mostrar la mentira');
        ctx.render();
      },
    },
  });

  /** Acertantes, engañados y puntos de una votación ya descubierta. */
  const outcome = (votes, truth) => {
    const { hits, fooled } = V.tally(votes, round.author, truth);
    const author = personName(round.author);
    return h('section', { class: 'card stack' },
      h('h3', {}, hits.length ? `Han acertado (${hits.length}): 1 punto cada uno` : 'No ha acertado nadie'), chips(hits),
      h('h3', {}, fooled.length
        ? `Se han equivocado (${fooled.length}): ${plural(fooled.length, 'punto', 'puntos')} para ${author}`
        : `Nadie se ha equivocado: ${author} no suma en esta votación`), chips(fooled));
  };

  /** Después de la última votación de una ronda. */
  function nextActions() {
    const over = V.tandaOver(state, book);
    const end = () => go({ ...state, phase: 'fin' });
    return over ? [bar(button('Ver el marcador', end, 'primary'))]
      : [button('Dejar la tanda aquí', end), bar(button(game.text.next, () => go(V.nextRound(state, book, game.roundExtras)), 'primary'))];
  }

  function authorScreen() {
    add(roundTitle(),
      h('h2', { class: 'votos-author' }, game.text.authorTitle, ' ', personChip(round.author)),
      outcome(round.votes, round.author),
      h('div', { class: 'stack' }, game.reading(entry, round)),
      ...(game.lie
        ? [bar(button('Votar cuál es la mentira', () => go({ ...state, phase: 'votar2' }), 'primary'))]
        : nextActions()));
  }

  function lieScreen() {
    add(roundTitle(), h('h2', {}, `La mentira era la ${round.lie + 1}`),
      game.reading(entry, round, round.lie), outcome(round.lieVotes, round.lie), ...nextActions());
  }

  // --- Fin de tanda ---
  function endScreen() {
    const points = V.scores(state, people);
    const all = counts.pending === 0 && counts.unwritten === 0;
    const more = counts.pending > 0;
    const toList = (kind) => button(all ? 'Ver la lista' : 'Seguir escribiendo', () => go({ ...state, phase: 'lista' }), kind);
    add(
      h('h2', {}, all ? '¡Ya han salido todos!' : 'Marcador de la partida'),
      h('p', {}, all ? 'Puedes terminar y sumar los puntos al marcador general.'
        : [more && game.text.pendingWarning(counts.pending),
          counts.unwritten > 0 && `${plural(counts.unwritten, 'persona no ha', 'personas no han')} terminado de escribir.`].filter(Boolean).join(' ')),
      // Una sola acción principal, según lo que toque.
      ...(all ? [button('Terminar el juego', () => ctx.requestFinish(), 'primary'), toList()]
        : more ? [button(`Otra tanda (${tandaSize})`, startTanda, 'primary'), toList()]
          : [toList('primary'), button('Terminar el juego', () => ctx.requestFinish())]),
      button('Menú (la partida queda guardada)', () => ctx.goMenu()),
      h('h3', {}, 'Equipos'), scoreTable(teamMeans(points), { kind: 'teams', unit: 'Media' }),
      h('h3', {}, 'Personas'), scoreTable(points));
  }

  // --- Qué se pinta ---
  if (state.phase !== 'lista') { view.writing = null; view.adding = false; } // p. ej., tras «Deshacer»
  if (view.writing) return writeScreen(view.writing);
  if (view.adding) return addScreen();
  ({ lista: listScreen, leer: readScreen, votar: authorVote, autor: authorScreen, votar2: lieVote, mentira: lieScreen, fin: endScreen })[state.phase]();
}
