// Refranes: se ve el final y hay que decir cómo empieza.
import { h, button, loadCss, participantPicker, personChip, scoreTable, segmented, toast } from '../../core/ui.js';
import { LEVELS, getPerson, personName } from '../../core/people.js';
import { teamMeans } from '../../core/scoring.js';
import { countdown } from '../../core/timer.js';
import { unlockAudio } from '../../core/audio.js';
import { getContent } from '../contenido/source.js';
import { isSpent, pick } from '../contenido/logic.js';
import { createGame, currentPlayer, completeRounds, finish, markTurn, peoplePoints, position } from './logic.js';

loadCss(import.meta.url); // al arrancar, para que también quede guardado para jugar sin internet

export function mount(el, ctx) {
  const s = ctx.state;
  ctx.setFinish(() => finish(ctx.state));
  if (!s) {
    el.append(participantPicker({
      onConfirm: (ids) => { ctx.save(createGame(ids.map(getPerson))); ctx.render(); },
    }));
    return;
  }
  // Si al entrar la cuenta atrás estaba en marcha, es que se ha recargado o salido: el tiempo se da por acabado.
  const phase = s.phase === 'cuenta' ? 'fin' : s.phase;
  ({ turno: turnScreen, fin: endScreen, solucion: solutionScreen, vuelta: roundScreen })[phase](el, ctx, s);
}

/** Cabecera de turno: por dónde va la partida. */
function progress(s) {
  const { round, turn, of } = position(s);
  return h('p', { class: 'hint center' }, `Vuelta ${round} · Turno ${turn} de ${of}`);
}
/** Solo la parte final, que es lo único que se puede ver antes de la solución. */
const endingCard = (s) => h('p', { class: 'card refranes-text' }, `…${s.current.final}`);

// --- «Le toca a Marta» ---
function turnScreen(el, ctx, s) {
  const id = currentPlayer(s);
  const notice = h('p', { class: 'card notice', role: 'status' });
  const show = button('Mostrar refrán', () => {
    unlockAudio(); // dentro del toque: si no, Android bloquea el pitido
    start(el, ctx, s);
  }, 'primary');
  // Avisa antes de empezar si el nivel elegido está agotado.
  const check = () => {
    const level = s.levels[id];
    const list = getContent('refranes', level);
    const label = LEVELS.find((l) => l.id === level).label.toLowerCase();
    notice.textContent = list.length === 0
      ? `No hay refranes de nivel ${label}. Elige otro nivel o añádelos en «Refranes y palabras».`
      : `Ya han salido todos los refranes de nivel ${label}. A partir de ahora se repetirán.`;
    notice.hidden = list.length > 0 && !isSpent(list, ctx.persist.get('gastados', []));
    show.disabled = list.length === 0;
  };
  check();
  el.append(progress(s),
    h('section', { class: 'card stack center' },
      h('h2', {}, 'Le toca a'),
      h('p', { class: 'refranes-name' }, personChip(id)),
      segmented({
        label: `Nivel para ${personName(id)}`,
        options: LEVELS,
        value: s.levels[id],
        onChange: (v) => { s.levels[id] = v; ctx.save(s); check(); }, // se recuerda para sus próximos turnos
      })),
    notice, show);
}

/** Elige refrán, lo da por gastado y arranca la cuenta atrás. */
function start(el, ctx, s) {
  const { item, used } = pick(getContent('refranes', s.levels[currentPlayer(s)]), ctx.persist.get('gastados', []), s.last ? [s.last] : []);
  ctx.persist.set('gastados', [...used, item.id]); // también para partidas futuras
  const next = { ...s, phase: 'cuenta', current: { inicio: item.inicio, final: item.final }, last: item.id };
  ctx.save(next);
  // Se pinta aquí y no en mount: así, cualquier recarga cae en «Tiempo finalizado».
  const to = (phase) => { ctx.save({ ...next, phase }); ctx.render(); };
  const { segundos, pitido } = ctx.settings;
  const timer = countdown({ seconds: segundos, sound: pitido, onEnd: () => to('fin') });
  ctx.onCleanup(timer.stop);
  el.replaceChildren(progress(s), whoLine(s), endingCard(next), timer.el, button('Solución', () => to('solucion')));
  window.scrollTo(0, 0);
}
const whoLine = (s) => h('p', { class: 'center' }, personChip(currentPlayer(s)));

// --- Tiempo finalizado ---
function endScreen(el, ctx, s) {
  el.append(progress(s), whoLine(s), endingCard(s),
    h('h2', { class: 'center refranes-end', role: 'status' }, '⏱ Tiempo finalizado'),
    button('Solución', () => { ctx.save({ ...s, phase: 'solucion' }); ctx.render(); }, 'primary'));
}

// --- Solución y decisión del coordinador ---
function solutionScreen(el, ctx, s) {
  const id = currentPlayer(s);
  const mark = (ok) => () => {
    ctx.commit(markTurn(s, ok), `${ok ? 'correcto' : 'incorrecto'} de ${personName(id)}`);
    toast(ok ? `1 punto para ${personName(id)}.` : `${personName(id)} no suma esta vez.`);
    ctx.render();
  };
  el.append(progress(s), whoLine(s),
    h('p', { class: 'card refranes-text' }, h('strong', {}, s.current.inicio), ` ${s.current.final}`),
    h('h3', { class: 'center' }, '¿Lo ha dicho bien?'),
    h('div', { class: 'refranes-marks' },
      button('✓ Correcto', mark(true), 'ok'), button('✗ Incorrecto', mark(false), 'bad')));
}

// --- Fin de vuelta: todos llevan los mismos turnos ---
function roundScreen(el, ctx, s) {
  const points = peoplePoints(s);
  const rounds = completeRounds(s);
  el.append(
    h('h2', { class: 'center' }, rounds === 1 ? 'Primera vuelta completa' : `${rounds} vueltas completas`),
    h('p', { class: 'center' }, 'Todos han jugado los mismos turnos.'),
    button('Otra vuelta', () => { ctx.save({ ...s, phase: 'turno' }); ctx.render(); }, 'primary'),
    button('Terminar', ctx.requestFinish),
    h('h3', {}, 'Equipos'), scoreTable(teamMeans(points), { kind: 'teams', unit: 'Media' }),
    h('h3', {}, 'Personas'), scoreTable(points));
}
