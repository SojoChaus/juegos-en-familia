// Protección contra el doble toque, para que nada secreto salga ni se salte por accidente.
import { h, confirmDialog } from '../../core/ui.js';

const GUARD_MS = 400;

/**
 * Barra fija abajo con la acción principal. Durante un instante ignora los toques: al pasar de pantalla,
 * el botón nuevo queda justo donde estaba el anterior, y un doble toque en «Mostrar autor» pulsaría
 * también «Siguiente» y se saltaría el resultado.
 */
export function actionBar(className, ...content) {
  const el = h('div', { class: className }, content);
  const born = performance.now();
  el.addEventListener('click', (e) => {
    if (performance.now() - born < GUARD_MS) { e.stopPropagation(); e.preventDefault(); }
  }, true); // en captura: antes de que llegue al botón
  return el;
}

/** Confirmación previa a enseñar un secreto. Un «sí» instantáneo es un doble toque: se vuelve a preguntar. */
export async function confirmSecret(title, body, yes) {
  for (;;) {
    const opened = performance.now();
    const ok = await confirmDialog(title, body, yes);
    if (!ok || performance.now() - opened >= GUARD_MS) return ok;
  }
}
