// Pitido sin archivos de sonido.
let audioCtx = null;

/** Llamar DENTRO de un toque del usuario: Android bloquea el sonido si no. */
export function unlockAudio() {
  const AC = window.AudioContext ?? window.webkitAudioContext;
  if (!AC) return;
  audioCtx ??= new AC();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
}

/** Dos pitidos seguidos, para que se oigan con ruido en la sala. */
export function beep() {
  if (!audioCtx) return;
  [0, 0.28].forEach((delay) => {
    const t = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.35, t + 0.02); // subida suave: sin chasquido
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  });
}
