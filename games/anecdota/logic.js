// Lógica pura de «anécdota»: qué se escribe y cuándo está completo. El resto, en games/votos/logic.js.
export const emptyEntry = () => ({ text: '', done: false });
export const hasText = (entry) => entry.text.trim() !== '';
/** Motivo por el que no se puede finalizar, o null si está completa. */
export const problem = (entry) => (hasText(entry) ? null : 'Escribe o dicta tu anécdota antes de finalizar.');
