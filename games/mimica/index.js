// Mímica: una persona actúa y su equipo adivina la palabra.
import { h, button, loadCss, participantPicker, personChip, scoreTable, segmented } from '../../core/ui.js';
import { getPerson, getTeam, personName, shuffle } from '../../core/people.js';
import { countdown } from '../../core/timer.js';
import { unlockAudio } from '../../core/audio.js';
import { getContent } from '../contenido/source.js';
import { pick } from '../contenido/logic.js';
import { createGame, currentTurn, finish, lonelyTeams, markTurn, nextTurn, roundClosed, scores, secondsLeft } from './logic.js';

const NIVELES = [{ id: 'facil', label: 'Fácil' }, { id: 'medio', label: 'Medio' }];
const teamName = (id) => getTeam(id)?.name ?? 'Equipo borrado';

loadCss(import.meta.url); // al arrancar, para que también quede guardado para jugar sin internet

export function mount(el, ctx) {
  const s = ctx.state;
  ctx.setFinish(() => finish(ctx.state));
  if (!s) return setupScreen(el, ctx);
  // El tiempo sigue corriendo aunque se recargue: si ya ha pasado, se da por finalizado.
  const phase = s.phase === 'cuenta' && secondsLeft(s) === 0 ? 'fin' : s.phase;
  ({ turno: turnScreen, cuenta: playScreen, fin: playScreen, quien: guesserScreen, resultado: resultScreen })[phase](el, ctx, { ...s, phase });
}

// --- Participantes y nivel ---
function setupScreen(el, ctx) {
  let nivel = 'facil';
  el.append(
    h('section', { class: 'card stack' }, h('h3', {}, 'Nivel de las palabras'),
      segmented({ label: 'Nivel de las palabras', options: NIVELES, value: nivel, onChange: (v) => { nivel = v; } })),
    participantPicker({
      validate: (ids) => {
        const [alone] = lonelyTeams(ids.map(getPerson));
        return alone && `En ${teamName(alone.id)} solo juega ${personName(alone.members[0])}. Hacen falta al menos 2 personas por equipo.`;
      },
      // Se baraja para que no actúen siempre primero los mismos.
      onConfirm: (ids) => { ctx.save(createGame(shuffle(ids.map(getPerson)), nivel)); ctx.render(); },
    }));
}

/** «Actúa Marta (Equipo Rojo)» */
function actorCard(s) {
  const { team, actor } = currentTurn(s);
  return h('section', { class: 'card stack center' },
    h('h2', {}, 'Actúa'), h('p', { class: 'mimica-name' }, personChip(actor)),
    h('p', {}, `Adivina ${teamName(team.id)}`));
}

// --- Antes de ver la palabra ---
function turnScreen(el, ctx, s) {
  const { actor } = currentTurn(s);
  const empty = h('p', { class: 'card notice' }, 'No hay palabras de este nivel. Elige el otro o añádelas en «Refranes y palabras».');
  const see = button('Ver palabra', () => {
    if (!s.word) draw(ctx, s);
    wordScreen(el, ctx, s);
  }, 'primary');
  const check = () => { see.disabled = getContent('mimica', s.nivel).length === 0; empty.hidden = !see.disabled; };
  check();
  el.append(actorCard(s),
    segmented({
      label: 'Nivel de las palabras',
      options: NIVELES,
      value: s.nivel,
      onChange: (v) => {
        if (v === s.nivel) return;
        Object.assign(s, { nivel: v, word: null, discarded: [] }); // la palabra era del otro nivel
        ctx.save(s);
        check();
      },
    }),
    empty,
    h('p', { class: 'center' }, `Dale el móvil a ${personName(actor)}. Nadie más puede mirar.`), see);
}

/** Saca una palabra nueva. La que había se descarta, sin gastarla. */
function draw(ctx, s) {
  if (s.word) s.discarded = [...s.discarded, s.word.id];
  const { item, used, recycled } = pick(getContent('mimica', s.nivel), ctx.persist.get('usadas', []), s.discarded);
  if (recycled) ctx.persist.set('usadas', used);
  s.word = { id: item.id, texto: item.texto, categoria: item.categoria };
  ctx.save(s);
}

// --- Palabra a la vista. No se guarda como fase: al recargar se vuelve a «Ver palabra». ---
function wordScreen(el, ctx, s) {
  el.replaceChildren(
    h('p', { class: 'center' }, 'Solo para ', personChip(currentTurn(s).actor)),
    h('section', { class: 'card stack center' },
      h('p', { class: 'mimica-word' }, s.word.texto),
      s.word.categoria && h('p', { class: 'hint' }, s.word.categoria)),
    button('Comenzar', () => {
      unlockAudio(); // dentro del toque: si no, Android bloquea el pitido
      ctx.persist.set('usadas', [...ctx.persist.get('usadas', []), s.word.id]); // solo se gasta la que se juega
      const { segundos } = ctx.settings;
      ctx.save({ ...s, phase: 'cuenta', seconds: segundos, endsAt: Date.now() + segundos * 1000 });
      ctx.render();
    }, 'primary'),
    button('Otra palabra', () => { draw(ctx, s); wordScreen(el, ctx, s); }),
    h('p', { class: 'hint center' }, 'Al comenzar, la palabra se oculta y empieza a contar el tiempo.'));
  window.scrollTo(0, 0);
}

// --- Cuenta atrás y tiempo finalizado ---
function playScreen(el, ctx, s) {
  const { team, actor } = currentTurn(s);
  const running = s.phase === 'cuenta';
  el.append(h('p', { class: 'center' }, 'Actúa ', personChip(actor)));
  if (running) {
    const timer = countdown({
      seconds: secondsLeft(s),
      total: s.seconds, // tras recargar, la barra sigue por donde iba
      sound: ctx.settings.pitido,
      onEnd: () => { ctx.save({ ...s, phase: 'fin' }); ctx.render(); },
    });
    ctx.onCleanup(timer.stop);
    el.append(timer.el);
  } else {
    el.append(h('h2', { class: 'center mimica-end', role: 'status' }, '⏱ Tiempo finalizado'),
      h('p', { class: 'center' }, `¿La ha adivinado ${teamName(team.id)} a tiempo?`));
  }
  el.append(h('div', { class: 'mimica-marks' },
    button('¡Acertada!', () => { ctx.save({ ...s, phase: 'quien' }); ctx.render(); }, 'ok'),
    button('No acertada', () => {
      ctx.commit(markTurn(s, null), `no acertada de ${personName(actor)}`);
      ctx.render();
    }, 'bad')));
  if (running) el.append(peekButton(s.word.texto));
}

/** Enseña la palabra solo mientras se mantiene pulsado. */
function peekButton(texto) {
  const HIDDEN = 'Palabra oculta';
  const word = h('p', { class: 'mimica-peek' }, HIDDEN);
  const toggle = (on) => { word.textContent = on ? texto : HIDDEN; word.classList.toggle('is-visible', on); };
  const hide = () => toggle(false);
  const btn = button('👁 Mantén pulsado para verla', null, 'plain', {
    class: 'btn btn-plain mimica-hold',
    onpointerdown: (e) => {
      unlockAudio(); // tras una recarga, recupera el pitido
      try { btn.setPointerCapture(e.pointerId); } catch { /* sin captura también funciona */ }
      toggle(true);
    },
    onpointerup: hide,
    onpointercancel: hide,
    onlostpointercapture: hide,
    oncontextmenu: (e) => e.preventDefault(), // pulsación larga en Android
    onkeydown: (e) => { if (e.key === ' ' || e.key === 'Enter') toggle(true); },
    onkeyup: hide,
    onblur: hide,
  });
  return h('section', { class: 'card stack center' }, word, btn, h('p', { class: 'hint' }, 'Solo para quien actúa.'));
}

// --- ¿Quién la ha adivinado? ---
function guesserScreen(el, ctx, s) {
  const { team, actor } = currentTurn(s);
  el.append(h('h2', { class: 'center' }, '¿Quién la ha adivinado?'),
    ...team.members.filter((id) => id !== actor).map((id) => button(personName(id), () => {
      ctx.commit(markTurn(s, id), `acierto de ${personName(id)} con ${personName(actor)}`);
      ctx.render();
    })),
    // El tiempo ha seguido corriendo: volver no lo alarga.
    button('‹ No la han acertado aún', () => { ctx.save({ ...s, phase: 'cuenta' }); ctx.render(); }, 'danger'));
}

// --- Resultado del turno: aquí se descubre la palabra ---
function resultScreen(el, ctx, s) {
  const { actor, guesser, teamId } = s.turns.at(-1);
  const closed = roundClosed(s);
  el.append(
    h('section', { class: 'card stack center' },
      h('h2', {}, guesser ? '¡Acertada!' : 'No acertada'),
      h('p', {}, 'La palabra era'), h('p', { class: 'mimica-word' }, s.word.texto),
      guesser && h('p', {}, `1 punto para ${personName(actor)}, 1 para ${personName(guesser)} y 1 para ${teamName(teamId)}.`)),
    button('Siguiente', () => { ctx.save(nextTurn(s)); ctx.render(); }, 'primary'),
    // Solo se propone si todos los equipos llevan los mismos turnos.
    closed ? button('Terminar', ctx.requestFinish) : '',
    h('h3', {}, 'Palabras acertadas'), scoreTable(scores(s).teams, { kind: 'teams', unit: 'Aciertos' }));
}
