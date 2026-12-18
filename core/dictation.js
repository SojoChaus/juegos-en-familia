// Dictado por voz con el reconocimiento de Chrome/Edge. Necesita HTTPS (o localhost) e internet.
import { h, toast } from './ui.js';

const Recognition = typeof window === 'undefined' ? null
  : window.SpeechRecognition ?? window.webkitSpeechRecognition;
export const dictationSupported = () => Boolean(Recognition);

const ERRORS = {
  'not-allowed': 'Da permiso al micrófono en Chrome para poder dictar.',
  'service-not-allowed': 'Este navegador no permite dictar. Escríbelo a mano.',
  'audio-capture': 'No se encuentra ningún micrófono.',
  network: 'El dictado necesita internet. Puedes escribirlo a mano.',
};

/**
 * Botón que añade lo dictado al final de un <textarea>.
 * Devuelve { el, stop }. Registrar `stop` con ctx.onCleanup.
 * Si no hay soporte, `el` es un aviso para escribir a mano.
 */
export function dictationButton(textarea, { label = 'Dictar' } = {}) {
  if (!Recognition) {
    return { el: h('p', { class: 'hint' }, 'Este navegador no permite dictar. Escríbelo a mano.'), stop() {} };
  }
  let rec = null;
  let active = false;
  let heard = ''; // lo reconocido en la frase actual
  const live = h('p', { class: 'dictation-live', 'aria-live': 'polite' });
  const btn = h('button', { type: 'button', class: 'btn btn-plain', onclick: () => (active ? stop() : start()) });
  const el = h('div', { class: 'dictation' }, btn, live);

  function paint() {
    btn.textContent = active ? '■ Parar dictado' : `🎤 ${label}`;
    btn.classList.toggle('is-recording', active);
    live.textContent = active ? heard || 'Te escucho…' : '';
  }
  // Pasa la frase al cuadro y dispara «input» para que el juego la autoguarde.
  function flush() {
    const text = heard.trim();
    heard = '';
    if (!text) return;
    const before = textarea.value.trimEnd();
    const capital = !before || /[.!?…]$/.test(before);
    const piece = capital ? text[0].toLocaleUpperCase('es') + text.slice(1) : text;
    textarea.value = before ? `${before} ${piece}` : piece;
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function listen() {
    // Frase a frase y reiniciando: el modo continuo duplica palabras en Chrome para Android.
    const r = new Recognition();
    rec = r;
    r.lang = 'es-ES';
    r.continuous = false;
    r.interimResults = true;
    r.onresult = (e) => {
      if (rec !== r) return;
      heard = Array.from(e.results, (x) => x[0].transcript).join(' ').replace(/\s+/g, ' ');
      paint();
    };
    r.onerror = (e) => {
      if (rec !== r || e.error === 'no-speech' || e.error === 'aborted') return;
      active = false;
      toast(ERRORS[e.error] ?? 'El dictado ha fallado. Puedes escribirlo a mano.');
    };
    r.onend = () => {
      if (rec !== r) return;
      flush();
      rec = null;
      if (active) setTimeout(() => active && !rec && listen(), 150);
      paint();
    };
    try { r.start(); } catch { active = false; rec = null; }
    paint();
  }
  function start() { active = true; heard = ''; listen(); }
  /** Para y vuelca al momento lo oído, para no perderlo si se cambia de pantalla. */
  function stop() {
    active = false;
    const r = rec;
    rec = null;
    flush();
    r?.abort();
    paint();
  }
  paint();
  return { el, stop };
}
