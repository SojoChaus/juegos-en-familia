// Cuenta atrás visual. Se basa en el tiempo real, así que no se retrasa si el móvil va lento.
import { h } from './ui.js';
import { beep } from './audio.js';

/**
 * Crea la cuenta atrás y la arranca. `total`: duración completa, si se retoma a medias (para la barra).
 * Devuelve { el, stop }. Registrar `stop` con ctx.onCleanup.
 */
export function countdown({ seconds, total = seconds, sound = true, onEnd }) {
  const num = h('span', { class: 'timer-num' }, String(Math.ceil(seconds)));
  const bar = h('div', { class: 'timer-bar' });
  const el = h('div', { class: 'timer', role: 'timer' }, num, h('div', { class: 'timer-track' }, bar));
  const end = performance.now() + seconds * 1000;
  let id = null;
  const stop = () => { clearInterval(id); id = null; };
  const tick = () => {
    const left = Math.max(0, end - performance.now());
    num.textContent = String(Math.ceil(left / 1000));
    bar.style.width = `${(left / (total * 1000)) * 100}%`;
    el.classList.toggle('timer-low', left <= Math.min(10000, total * 400)); // tramo final en rojo
    if (left === 0) {
      stop();
      if (sound) beep();
      navigator.vibrate?.(300);
      onEnd?.();
    }
  };
  id = setInterval(tick, 100);
  bar.style.width = `${(seconds / total) * 100}%`;
  return { el, stop };
}
