// Los cinco juegos: datos del menú, reglas que se leen a todos y ajustes.
import { mount as refranes } from '../games/refranes/index.js';
import { mount as mimica } from '../games/mimica/index.js';
import { mount as anecdota } from '../games/anecdota/index.js';
import { mount as verdades } from '../games/verdades/index.js';
import { mount as precio } from '../games/precio/index.js';

const PITIDO = { key: 'pitido', label: 'Pitido al acabar el tiempo', type: 'boolean', default: true };

/** Se añade al final de las reglas de todos los juegos. */
export const GENERAL_SCORING = [
  'Al terminar la partida, el marcador general suma 5 puntos al primero, 3 al segundo, 2 al tercero y 1 a los demás participantes.',
  'Los equipos suman igual, según su puesto.',
  'Los empatados se llevan los mismos puntos. Quien acaba a cero recibe 1 punto por participar.',
];

export const GAMES = [
  {
    id: 'refranes', title: 'Refranes', icon: '💬', color: '#8c2f39', mount: refranes,
    tagline: 'Te doy el final. ¿Cómo empieza?',
    minimum: 'Primero hay que completar una vuelta, para que todos hayan jugado.', // se ve al pulsar «Terminar» demasiado pronto
    settings: [
      { key: 'segundos', label: 'Segundos para responder', type: 'number', min: 3, max: 60, step: 1, default: 5 },
      PITIDO,
    ],
    rules: {
      objetivo: 'Averiguar cómo empieza un refrán a partir de su final.',
      pasos: [
        'La app dice a quién le toca. Se juega por turnos, alternando equipos.',
        'Aparece el final de un refrán, adecuado a la edad de esa persona.',
        (s) => `Esa persona tiene ${s.segundos} segundos para decir en voz alta cómo empieza. Nadie puede ayudarla.`,
        'Cuando acaba el tiempo, se muestra la solución y el coordinador decide si era correcta.',
        'Si falla, no hay rebote: nadie más puede responder y se pasa a la persona siguiente.',
        'Todos juegan los mismos turnos: si se termina a mitad de una vuelta, esa vuelta no cuenta.',
      ],
      puntos: ['1 punto por cada refrán acertado.', 'Los equipos se ordenan por la media de puntos de sus jugadores, así da igual que uno tenga más gente.'],
    },
  },
  {
    id: 'mimica', title: 'Mímica', icon: '🎭', color: '#1f5673', mount: mimica,
    tagline: 'Sin hablar, que lo adivine tu equipo',
    minimum: 'Primero tienen que haber jugado todos los equipos.',
    settings: [
      { key: 'segundos', label: 'Segundos para adivinar', type: 'number', min: 15, max: 300, step: 5, default: 60 },
      PITIDO,
    ],
    rules: {
      objetivo: 'Conseguir que tu equipo adivine una palabra solo con gestos.',
      pasos: [
        'La app dice qué equipo juega y quién actúa. Los equipos se alternan.',
        'Solo quien actúa mira la palabra. Si no le gusta, puede pedir otra sin penalización.',
        (s) => `Al pulsar «Comenzar», la palabra se oculta y hay ${s.segundos} segundos.`,
        'No vale hablar, hacer sonidos, mover los labios diciendo la palabra ni señalar objetos de la sala.',
        'Solo puede responder el equipo de quien actúa. El coordinador decide si han acertado.',
        'Si se acaba el tiempo, no hay rebote y le toca al equipo siguiente.',
        'Todos los equipos juegan los mismos turnos: si se termina a mitad de una ronda, esa ronda no cuenta.',
      ],
      puntos: ['Si aciertan: 1 punto para el equipo, 1 para quien actúa y 1 para quien la adivina.', 'Los equipos se ordenan por palabras acertadas.'],
    },
  },
  {
    id: 'anecdota', title: 'Anécdota', icon: '📖', color: '#3f6134', mount: anecdota,
    tagline: '¿A quién le pasó esto?',
    settings: [
      { key: 'tanda', label: 'Anécdotas por tanda', type: 'number', min: 1, max: 20, step: 1, default: 6 },
    ],
    rules: {
      objetivo: 'Averiguar a quién pertenece cada anécdota, y que nadie descubra la tuya.',
      pasos: [
        'A lo largo del día, cada persona escribe o dicta en secreto una anécdota suya y real. Quien la dicte, que se vaya a otra habitación.',
        'Elige una que los demás no conozcan y no pongas nombres que te delaten.',
        (s) => `Después se juega en tandas de ${s.tanda}. El coordinador lee una al azar, sin decir de quién es.`,
        'A la de tres, todos señalan a la vez a quien creen que es el autor. El autor también señala a alguien, para disimular.',
        'Se apuntan los votos y se descubre al autor.',
      ],
      puntos: ['1 punto para cada persona que acierta el autor.', '1 punto para el autor por cada persona que se equivoca.', 'El voto del autor no cuenta.', 'Los equipos se ordenan por la media de puntos de sus jugadores.'],
    },
  },
  {
    id: 'verdades', title: '2 verdades, 1 mentira', icon: '🤥', color: '#6a3d7c', mount: verdades,
    tagline: '¿De quién son? ¿Cuál es falsa?',
    settings: [
      { key: 'tanda', label: 'Personas por tanda', type: 'number', min: 1, max: 20, step: 1, default: 5 },
    ],
    rules: {
      objetivo: 'Descubrir de quién son tres frases y cuál de ellas es mentira.',
      pasos: [
        'A lo largo del día, cada persona escribe o dicta en secreto tres frases sobre sí misma: dos verdaderas y una falsa. Quien dicte, que se vaya a otra habitación.',
        (s) => `Después se juega en tandas de ${s.tanda}. El coordinador lee las tres frases de alguien, sin decir de quién son.`,
        'Primera votación: a la de tres, todos señalan a quien creen que es el autor. El autor también señala a alguien, para disimular.',
        'Se descubre al autor.',
        'Segunda votación: todos menos el autor votan qué frase es la mentira, levantando 1, 2 o 3 dedos a la vez.',
        'Se descubre la mentira.',
      ],
      puntos: ['1 punto por acertar el autor y 1 punto por acertar la mentira.', 'En cada votación, 1 punto para el autor por cada persona que se equivoca.', 'Los equipos se ordenan por la media de puntos de sus jugadores.'],
    },
  },
  {
    id: 'precio', title: 'El precio justo', icon: '🏷️', color: '#8a4b08', mount: precio,
    tagline: '¿Cuánto cuesta? Gana quien más se acerque',
    settings: [],
    rules: {
      objetivo: 'Acercarse lo más posible al precio real de cada producto.',
      pasos: [
        'El coordinador prepara antes la lista de productos con sus precios. Por eso no juega.',
        'Sale un producto al azar y se lee en voz alta, sin decir el precio.',
        'Cada persona dice cuánto cree que cuesta y se apunta. Se puede repetir el precio de otra.',
        'Cuando han contestado todos, se muestra el precio real y quién se ha acercado más.',
        'Da igual pasarse o quedarse corto: solo cuenta la distancia.',
      ],
      puntos: ['3 puntos para quien más se acerca, 2 para el segundo y 1 para el tercero.', '2 puntos extra para quien acierte el precio exacto.', 'Los empatados se llevan los mismos puntos.', 'Los equipos se ordenan por la media de puntos de sus jugadores.'],
    },
  },
];

export const getGame = (id) => GAMES.find((g) => g.id === id) ?? null;
/** Las reglas pueden depender de los ajustes: aquí se convierten en texto. */
export const ruleText = (rule, settings) => (typeof rule === 'function' ? rule(settings) : rule);
