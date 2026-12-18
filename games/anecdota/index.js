// Anécdota: cada cual escribe la suya en secreto y los demás averiguan de quién es.
import { h } from '../../core/ui.js';
import { mountVotos, writeBox, plural } from '../votos/screens.js';
import { emptyEntry, hasText, problem } from './logic.js';

const game = {
  id: 'anecdota',
  emptyEntry,
  hasText,
  problem,
  /** Cuadro para escribir. `change(cambios)` autoguarda. */
  editor(entry, change) {
    const box = writeBox({ label: 'Tu anécdota', value: entry.text, onText: (text) => change({ text }) });
    return { boxes: [box], content: [box.el] };
  },
  /** Lo que se lee en voz alta. Sin autor. */
  reading: (entry) => h('p', { class: 'card votos-text' }, entry.text.trim()),
  text: {
    item: 'Anécdota',
    writeHelp: 'Una anécdota tuya y real que los demás no conozcan. No pongas nombres que te delaten.',
    readTitle: 'Léela en voz alta',
    authorTitle: 'Es de',
    next: 'Siguiente anécdota',
    pendingWarning: (n) => `${plural(n, 'anécdota escrita queda', 'anécdotas escritas quedan')} sin jugar.`,
  },
};

export const mount = (el, ctx) => mountVotos(el, ctx, game);
