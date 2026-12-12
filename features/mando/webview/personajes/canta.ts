import {
  currentLyricIndex,
  currentLyrics,
  isMusicPlaying,
  lyricsStatus,
  type MusicState,
  playbackPositionMs,
} from '../../../musica/webview/musicStore.js';

/** Cuánto dura una frase cantada: un arranque más un rato por palabra, sin pasar del renglón que sigue. */
const FRASE_MS = { base: 700, porPalabra: 420 };
/** Cada cuánto cambia de sílaba y cuántas de cada diez canta (las demás son un respiro). */
const SILABA_MS = 240;
const SILABAS_DE_DIEZ = 7;
/** El silbido va por frases: silba un rato y toma aire. */
const SILBIDO_MS = { frase: 4200, aire: 1400 };

/** Un número fijo de 0 a 9 para cada sílaba de cada renglón: la misma canción se canta igual siempre. */
const azar = (n: number): number => (Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) >>> 28) % 10;

/**
 * Si el guía canta ahora: mientras suena un renglón de la letra con tiempos, abre la boca a ratos, como por sílabas.
 * No sigue cada palabra: solo parece que canta. Callado en pausa, entre renglones, en instrumentales y sin tiempos.
 */
export function guiaCanta(state: MusicState, nowMs = Date.now()): boolean {
  if (!isMusicPlaying(state)) return false;
  const lineas = currentLyrics(state)?.lines;
  const i = currentLyricIndex(state, nowMs);
  if (!lineas || i < 0) return false;
  const texto = lineas[i].text.trim();
  if (!texto) return false;
  const inicio = lineas[i].timeMs ?? 0;
  const va = playbackPositionMs(state, nowMs) - inicio;
  const frase = FRASE_MS.base + FRASE_MS.porPalabra * texto.split(/\s+/).length;
  const sigue = lineas[i + 1]?.timeMs;
  const dura = sigue === undefined ? frase : Math.min(frase, sigue - inicio);
  if (va < 0 || va >= dura) return false;
  return azar(i * 131 + Math.floor(va / SILABA_MS)) < SILABAS_DE_DIEZ;
}

/**
 * Si el guía silba ahora: mientras suena algo que no puede cantar (instrumental, sin letra o con letra sin tiempos),
 * por frases con su respiro. Mientras la letra viene en camino, espera.
 */
export function guiaSilba(state: MusicState, nowMs = Date.now()): boolean {
  if (!isMusicPlaying(state)) return false;
  const letra = lyricsStatus(state);
  if (letra === 'loading' || (letra === 'ready' && currentLyrics(state)?.synced)) return false;
  return playbackPositionMs(state, nowMs) % (SILBIDO_MS.frase + SILBIDO_MS.aire) < SILBIDO_MS.frase;
}
