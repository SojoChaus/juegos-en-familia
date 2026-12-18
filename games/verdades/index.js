// 2 verdades, 1 mentira: como «anécdota», con tres frases y una segunda votación.
import { h } from '../../core/ui.js';
import { mountVotos, writeBox, plural } from '../votos/screens.js';
import { emptyEntry, hasText, problem, roundExtras, shownPhrases, liePosition } from './logic.js';

const game = {
  id: 'verdades',
  emptyEntry,
  hasText,
  problem,
  roundExtras, // orden de las frases, fijado y guardado con la ronda
  lie: { phrases: shownPhrases, position: liePosition }, // activa la segunda votación
  /** Tres cuadros y la marca de la mentira. `latest()` da lo último guardado, para no pisar otro cuadro. */
  editor(entry, change, latest) {
    const boxes = entry.phrases.map((value, i) => writeBox({
      label: `Frase ${i + 1}`, value, small: true,
      onText: (text) => change({ phrases: latest().phrases.map((p, j) => (j === i ? text : p)) }),
    }));
    const content = boxes.map((box, i) => h('section', { class: 'card stack' },
      h('h3', {}, `Frase ${i + 1}`), box.el,
      h('label', { class: 'check' },
        h('input', { type: 'radio', name: 'mentira', autocomplete: 'off', checked: entry.lie === i, onchange: () => change({ lie: i }) }),
        'Esta es la mentira')));
    return { boxes, content };
  },
  /** Las tres frases numeradas, sin autor. `lie` solo llega cuando ya se ha descubierto. */
  reading: (entry, round, lie = null) => h('ol', { class: 'card votos-text votos-phrases' },
    shownPhrases(entry, round).map((text, i) => h('li', {}, text.trim(),
      lie !== null && h('strong', { class: i === lie ? 'votos-lie' : 'votos-true' }, i === lie ? ' Mentira' : ' Verdad')))),
  text: {
    item: 'Persona',
    writeHelp: 'Escribe tres frases sobre ti: dos verdaderas y una falsa. Después marca cuál es la mentira. Saldrán desordenadas.',
    readTitle: 'Lee las tres frases en voz alta',
    authorTitle: 'Son de',
    next: 'Siguiente persona',
    pendingWarning: (n) => `${plural(n, 'persona que ya ha escrito queda', 'personas que ya han escrito quedan')} por salir.`,
  },
};

export const mount = (el, ctx) => mountVotos(el, ctx, game);
