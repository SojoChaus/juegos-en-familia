// Armazón: navegación, menú, reglas, cabecera de partida, autoguardado y resultado final.
import * as store from './store.js';
import { GAMES, GENERAL_SCORING, getGame, ruleText } from './registry.js';
import { h, button, toast, dialog, confirmDialog, scoreTable } from './ui.js';
import { buildResult, addResult } from './scoring.js';
import { getPeople } from './people.js';
import { unlockAudio } from './audio.js';
import { peopleScreen, scoreboardScreen, settingsScreen } from './screens.js';
import { mount as contentScreen } from '../games/contenido/index.js';

const root = document.getElementById('app');
const MAX_UNDO = 10;
let cleanups = []; // se ejecutan al cambiar de pantalla
const runCleanups = () => { const list = cleanups; cleanups = []; list.forEach((fn) => fn()); };
const go = (hash) => { location.hash = hash; };

// --- Ajustes de cada juego ---
const getSettings = (game) => ({
  ...Object.fromEntries(game.settings.map((s) => [s.key, s.default])),
  ...store.get(`settings:${game.id}`, {}),
});

// --- Cabecera común ---
function header(title, { back = '#/', color, actions = [] } = {}) {
  return h('header', { class: 'top', style: color && { '--game': color } },
    h('a', { class: 'top-back', href: back }, back === '#/' ? '‹ Menú' : '‹ Volver'),
    h('h1', {}, title),
    actions.length > 0 && h('div', { class: 'top-actions' }, actions));
}
function page(head, ...content) {
  root.replaceChildren(head, h('main', { class: 'page stack' }, content));
  window.scrollTo(0, 0);
}

// --- Reglas ---
function rulesView(game) {
  const settings = getSettings(game);
  const steps = game.rules.pasos.map((r) => ruleText(r, settings));
  const { objetivo, puntos } = game.rules;
  const speech = [game.title, objetivo, 'Cómo se juega.', ...steps, 'Puntuación.', ...puntos, 'Marcador general.', ...GENERAL_SCORING];
  return h('div', { class: 'rules stack' },
    h('p', { class: 'rules-goal' }, objetivo),
    h('h3', {}, 'Cómo se juega'), h('ol', {}, steps.map((t) => h('li', {}, t))),
    h('h3', {}, 'Puntuación'), h('ul', {}, puntos.map((t) => h('li', {}, t))),
    h('h3', {}, 'Marcador general'), h('ul', {}, GENERAL_SCORING.map((t) => h('li', {}, t))),
    speechButton(speech));
}
/** Lee las reglas en voz alta, si el dispositivo tiene voz. */
function speechButton(sentences) {
  if (!('speechSynthesis' in window)) return null;
  const READ = '🔊 Leer en voz alta';
  const btn = button(READ, () => {
    if (btn.dataset.on) return stopSpeech();
    speechSynthesis.cancel();
    btn.dataset.on = '1';
    btn.textContent = '■ Parar lectura';
    sentences.forEach((s, i) => { // frase a frase: Chrome corta los textos largos
      const u = new SpeechSynthesisUtterance(s);
      u.lang = 'es-ES';
      if (i === sentences.length - 1) u.onend = reset;
      speechSynthesis.speak(u);
    });
  });
  const reset = () => { delete btn.dataset.on; btn.textContent = READ; };
  const stopSpeech = () => { speechSynthesis.cancel(); reset(); };
  return btn;
}
const showRules = (game) => dialog({ title: `Cómo se juega: ${game.title}`, body: rulesView(game) })
  .then(() => window.speechSynthesis?.cancel());

// --- Menú ---
function menuScreen() {
  const people = getPeople().length;
  root.replaceChildren(h('main', { class: 'page stack menu' },
    h('h1', { class: 'menu-title' }, 'Juegos en familia'),
    people === 0 && h('a', { class: 'card notice', href: '#/personas' },
      h('strong', {}, 'Empieza por aquí: '), 'apunta a las personas y sus equipos.'),
    h('nav', { class: 'game-list', 'aria-label': 'Juegos' }, GAMES.map((g) =>
      h('a', { class: 'game-card', href: `#/juego/${g.id}`, style: { '--game': g.color } },
        h('span', { class: 'game-icon', 'aria-hidden': 'true' }, g.icon),
        h('span', { class: 'game-text' }, h('strong', {}, g.title), h('span', {}, g.tagline),
          store.get(`game:${g.id}`) && h('span', { class: 'game-saved' }, 'Partida a medias'))))),
    h('nav', { class: 'menu-links', 'aria-label': 'Más opciones' },
      h('a', { class: 'btn btn-plain', href: '#/marcador' }, '🏆 Marcador general'),
      h('a', { class: 'btn btn-plain', href: '#/personas' }, `👥 Personas y equipos (${people})`),
      h('a', { class: 'btn btn-plain', href: '#/contenido' }, '✏️ Refranes y palabras'),
      h('a', { class: 'btn btn-plain', href: '#/ajustes' }, '⚙️ Copia y datos'))));
  window.scrollTo(0, 0);
}

// --- Portada de un juego: reglas, ajustes y empezar o continuar ---
function settingsForm(game) {
  if (game.settings.length === 0) return null;
  const values = getSettings(game);
  const save = (key, value) => { values[key] = value; store.set(`settings:${game.id}`, values); };
  return h('section', { class: 'card stack' }, h('h3', {}, 'Ajustes'), game.settings.map((s) => {
    if (s.type === 'boolean') {
      return h('label', { class: 'check' },
        h('input', { type: 'checkbox', checked: values[s.key], onchange: (e) => save(s.key, e.target.checked) }), s.label);
    }
    const out = h('output', {}, String(values[s.key]));
    const step = (d) => () => {
      const v = Math.min(s.max, Math.max(s.min, values[s.key] + d));
      save(s.key, v);
      out.textContent = String(v);
      refreshRules();
    };
    return h('div', { class: 'stepper' }, h('span', {}, s.label),
      button('−', step(-s.step), 'plain', { 'aria-label': `Menos: ${s.label}` }), out,
      button('+', step(s.step), 'plain', { 'aria-label': `Más: ${s.label}` }));
  }));
}
// Las reglas citan los ajustes (p. ej., los segundos): se repintan al cambiarlos.
let refreshRules = () => {};

function introScreen(game) {
  const saved = store.get(`game:${game.id}`);
  const play = `#/juego/${game.id}/jugar`;
  const rules = h('details', { class: 'card', open: true }, h('summary', {}, 'Reglas y puntuación'));
  refreshRules = () => { while (rules.children.length > 1) rules.lastChild.remove(); rules.append(rulesView(game)); };
  refreshRules();
  cleanups.push(() => window.speechSynthesis?.cancel());
  const restart = async () => {
    if (!await confirmDialog('¿Empezar de cero?', 'Se borrará la partida que tienes a medias. No se puede recuperar.', 'Borrar y empezar', 'danger')) return;
    store.remove(`game:${game.id}`);
    go(play);
  };
  page(header(game.title, { color: game.color }),
    saved
      ? [button('Continuar partida', () => go(play), 'primary'), button('Nueva partida', restart)]
      : button('Empezar', () => go(play), 'primary'),
    rules, settingsForm(game));
}

// --- Partida ---
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && !wakeLock) wakeLock = await navigator.wakeLock?.request('screen');
    if (!on) { await wakeLock?.release(); wakeLock = null; }
  } catch { wakeLock = null; } // sin soporte o con poca batería: se sigue igual
}

function playScreen(game) {
  const KEY = `game:${game.id}`; // una partida guardada por juego: no se pisan entre sí
  let saved = store.get(KEY);
  let finishFn = null;
  let closed = false; // terminada o borrada: una limpieza tardía no debe resucitarla
  let gameCleanups = [];
  const el = h('main', { class: 'page stack' });
  const undoBtn = button('↶ Deshacer', undo, 'top');
  const write = (state, history) => {
    if (closed) return false;
    saved = { state, history };
    return store.set(KEY, saved);
  };
  const close = () => { closed = true; store.remove(KEY); };
  const cleanGame = () => { const l = gameCleanups; gameCleanups = []; l.forEach((fn) => fn()); };

  const ctx = {
    get state() { return saved?.state ?? null; },
    save(state) { return write(state, saved?.history ?? []); },
    commit(state, label) {
      // Se relee lo guardado: es la versión anterior aunque el juego haya modificado el objeto.
      const before = store.get(KEY);
      const history = before ? [...before.history, { label, state: before.state }].slice(-MAX_UNDO) : [];
      write(state, history);
    },
    render,
    onCleanup(fn) { gameCleanups.push(fn); },
    setFinish(fn) { finishFn = fn; },
    requestFinish,
    goMenu: () => go('#/'),
    get settings() { return getSettings(game); },
    persist: {
      get: (k, def = null) => store.get(`data:${game.id}:${k}`, def),
      set: (k, v) => store.set(`data:${game.id}:${k}`, v),
    },
  };

  function render() {
    cleanGame();
    finishFn = null;
    const last = saved?.history?.at(-1);
    undoBtn.hidden = !last;
    undoBtn.setAttribute('aria-label', last ? `Deshacer: ${last.label}` : 'Deshacer');
    el.replaceChildren();
    game.mount(el, ctx);
    window.scrollTo(0, 0);
  }
  async function undo() {
    const last = saved?.history?.at(-1);
    if (!last || !await confirmDialog('¿Deshacer?', `Se deshará: ${last.label}.`, 'Deshacer')) return;
    write(last.state, saved.history.slice(0, -1));
    render();
  }
  async function requestFinish() {
    const ranking = finishFn?.();
    const choice = await dialog({
      title: 'Terminar el juego',
      body: !ranking ? `Todavía no hay nada que puntuar. ${game.minimum ?? ''}`
        : ranking.warning ?? 'Se sumarán los puntos al marcador general y la partida se cerrará.',
      actions: [
        ranking && { label: 'Terminar y puntuar', value: 'score', kind: 'primary' },
        { label: 'Seguir jugando', value: null },
        { label: 'Salir y guardar para luego', value: 'leave' },
        saved && { label: 'Borrar la partida sin puntuar', value: 'discard', kind: 'danger' },
      ].filter(Boolean),
    });
    if (choice === 'leave') return go('#/');
    if (choice === 'discard') {
      if (!await confirmDialog('¿Borrar la partida?', 'Se perderán sus puntos y lo que se haya escrito en ella.', 'Borrar', 'danger')) return;
      close();
      return go('#/');
    }
    if (choice === 'score') {
      const result = buildResult(game.id, ranking);
      if (!addResult(result)) return; // no se ha guardado: la partida sigue viva
      close();
      cleanGame();
      finalScreen(game, result);
    }
  }

  cleanups.push(cleanGame, () => keepAwake(false));
  keepAwake(true);
  root.replaceChildren(header(game.title, {
    back: `#/juego/${game.id}`,
    color: game.color,
    actions: [button('? Reglas', () => showRules(game), 'top'), undoBtn, button('Terminar', requestFinish, 'top')],
  }), el);
  render();
}

function finalScreen(game, result) {
  page(header('Resultado', { color: game.color }),
    h('h2', { class: 'center' }, `🏆 ${game.title}`),
    h('h3', {}, 'Equipos'), scoreTable(result.teams, { kind: 'teams', unit: result.teamsByMean ? 'Media' : 'Aciertos' }),
    h('h3', {}, 'Personas'), scoreTable(result.people),
    h('a', { class: 'btn btn-primary', href: '#/marcador' }, 'Ver marcador general'),
    h('a', { class: 'btn btn-plain', href: '#/' }, 'Ir al menú'));
}

// --- Rutas. Al usar el hash, el botón «atrás» de Android funciona solo. ---
function route() {
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  runCleanups();
  refreshRules = () => {};
  const [section, id, sub] = location.hash.replace(/^#\/?/, '').split('/');
  const game = section === 'juego' && getGame(id);
  if (game) return sub === 'jugar' ? playScreen(game) : introScreen(game);
  if (section === 'personas') return page(header('Personas y equipos'), peopleScreen());
  if (section === 'marcador') return page(header('Marcador general'), scoreboardScreen());
  if (section === 'ajustes') return page(header('Copia y datos'), settingsScreen());
  if (section === 'contenido') {
    const el = h('div', { class: 'stack' });
    page(header('Refranes y palabras'), el);
    return contentScreen(el);
  }
  return menuScreen();
}

window.addEventListener('hashchange', route);
// Tras recargar, el sonido queda bloqueado hasta un toque: sirve cualquiera.
document.addEventListener('pointerdown', unlockAudio);
window.addEventListener('jf:save-error', () => toast('¡Atención! No se ha podido guardar. Libera espacio en el móvil.'));
// Android suelta el bloqueo de pantalla al cambiar de app: se vuelve a pedir al regresar.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && location.hash.endsWith('/jugar')) { wakeLock = null; keepAwake(true); }
});
route();

// Pide al navegador que no borre los datos por falta de espacio.
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then((reg) => {
    // Guarda lo ya cargado para poder abrir la app si falla internet.
    const urls = [location.href.split('#')[0], ...performance.getEntriesByType('resource').map((r) => r.name)]
      .filter((u) => u.startsWith(location.origin));
    reg.active?.postMessage({ type: 'cache', urls });
  }).catch((err) => console.warn('Sin modo sin conexión', err));
}
