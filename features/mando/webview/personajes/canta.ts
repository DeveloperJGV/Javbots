import {
  currentLyricIndex,
  currentLyrics,
  isMusicPlaying,
  lyricsStatus,
  type MusicState,
  playbackPositionMs,
} from '../../../musica/webview/musicStore.js';
import { bpmLuz } from '../luces/animo.js';

/**
 * Un renglón se canta hasta el que sigue. Esto es solo el tope, holgado para las canciones lentas: si el siguiente
 * tarda más, lo que queda es música sin letra y se calla (sigue meciéndose).
 */
const TOPE_MS = { base: 4000, porPalabra: 700 };
/** Una sílaba a paso normal, cuánto se estira antes de que lo que sobra se vaya a las notas largas, y el respiro. */
const SILABA = { ms: 210, estira: 2, respiroMs: 160 };
/** La nota larga: desde cuándo lo es, cuándo se abre del todo, cuándo entra el vibrato y cada cuánto va y viene. */
const NOTA = { larga: 600, abre: 240, vibrato: 720, vaiven: 240 };
/** Lo que tarda la boca en abrir cada sílaba (la consonante). */
const CONSONANTE_MS = 80;
/** Los golpes de la canción que tarda en mecerse de un lado al otro y volver. */
const MECE_GOLPES = 4;
/** El silbido va por frases: silba un rato y toma aire. */
const SILBIDO_MS = { frase: 4200, aire: 1400 };

/**
 * La boca al cantar: cerrada, chica (i), media (e), abierta (a), redonda (o, u) y redonda grande (o sostenida). Las dos
 * de vibrato son la misma nota con la quijada un pixel arriba: tiembla sin cerrarse.
 */
export type BocaCanto =
  | 'cerrada'
  | 'chica'
  | 'media'
  | 'abierta'
  | 'abiertaVibra'
  | 'redonda'
  | 'redondaGrande'
  | 'redondaVibra';

/** Cómo está el guía al cantar en un instante. */
export interface Canto {
  boca: BocaCanto;
  /** Sostiene una nota: levanta la cabeza y las cejas. */
  sostiene: boolean;
  /** Hacia dónde se mece con el ritmo, de -2 a 2. */
  mece: number;
  /** El golpe de la canción: sube los hombros. */
  golpe: boolean;
}

interface Silaba {
  vocal: string;
  /** Cierra una frase (una coma o el final del renglón): ahí se queda la nota. */
  final: boolean;
  ms: number;
}

/** Las sílabas de un renglón, a ojo: una por grupo de vocales (sin ellas, como en japonés, una por cada dos letras). */
function silabasDe(texto: string): Silaba[] {
  const silabas: Silaba[] = [];
  for (const palabra of texto.split(/\s+/)) {
    const letras = palabra
      .normalize('NFD')
      .toLowerCase()
      .replace(/[^\p{L},;.!?…]/gu, '');
    const sonidos =
      letras.match(/[aeiouy]+/g) ??
      (letras.match(/\p{L}{1,2}/gu) ?? []).map((_, i) => 'aeo'[i % 3]);
    sonidos.forEach((v, i) =>
      silabas.push({
        vocal: /[aeo]/.exec(v)?.[0] ?? v[0],
        final: i === sonidos.length - 1 && /[,;.!?…]$/.test(letras),
        ms: SILABA.ms,
      }),
    );
  }
  if (silabas.length) silabas[silabas.length - 1].final = true;
  return silabas;
}

/** Reparte el tiempo del renglón: todas se estiran hasta un punto y lo que sobra se queda en las notas largas. */
function repartir(silabas: Silaba[], dura: number): Silaba[] {
  const estira = Math.min(SILABA.estira, dura / (silabas.length * SILABA.ms));
  const sobra = dura - silabas.length * SILABA.ms * estira;
  // La última del renglón es la más larga: cuenta doble
  const partes = silabas.filter((s) => s.final).length + 1;
  return silabas.map((s, i) => ({
    ...s,
    ms: SILABA.ms * estira + (s.final ? (sobra * (i === silabas.length - 1 ? 2 : 1)) / partes : 0),
  }));
}

/** La boca a los `va` ms de empezar el renglón. */
function bocaEn(silabas: Silaba[], va: number): Pick<Canto, 'boca' | 'sostiene'> {
  let desde = 0;
  for (const { vocal, final, ms } of silabas) {
    const e = va - desde;
    desde += ms;
    if (e >= ms) continue;
    if (final && ms > NOTA.larga && e >= ms - SILABA.respiroMs)
      return { boca: 'cerrada', sostiene: false };
    if (e < Math.min(CONSONANTE_MS, ms / 3)) return { boca: 'chica', sostiene: false };
    const redonda = vocal === 'o' || vocal === 'u';
    if (ms > NOTA.larga && e >= NOTA.abre) {
      const vibra = e >= NOTA.vibrato && Math.floor((e - NOTA.vibrato) / NOTA.vaiven) % 2 === 0;
      if (redonda) return { boca: vibra ? 'redondaVibra' : 'redondaGrande', sostiene: true };
      return { boca: vibra ? 'abiertaVibra' : 'abierta', sostiene: true };
    }
    const boca = redonda
      ? 'redonda'
      : vocal === 'a'
        ? 'abierta'
        : vocal === 'e'
          ? 'media'
          : 'chica';
    return { boca, sostiene: false };
  }
  return { boca: 'cerrada', sostiene: false };
}

/** El último renglón repartido (se pregunta en cada cuadro). */
let ultimo: { texto: string; dura: number; silabas: Silaba[] } | null = null;

/**
 * Cómo canta el guía ahora, en una canción con letra y tiempos: la boca según las vocales del renglón, con la nota
 * sostenida al final y su respiro, meciéndose con el ritmo. No sigue la voz de verdad: los tiempos son por renglón.
 * Entre renglones calla y se sigue meciendo. null en pausa, en instrumentales y sin tiempos.
 */
export function guiaCanta(state: MusicState, nowMs = Date.now()): Canto | null {
  if (!isMusicPlaying(state)) return null;
  const letra = currentLyrics(state);
  if (!letra?.synced || !letra.lines) return null;
  const pos = playbackPositionMs(state, nowMs);
  const golpes = (pos / 60_000) * bpmLuz(state.track?.tempo);
  const ritmo = {
    mece: Math.round(2 * Math.sin((2 * Math.PI * golpes) / MECE_GOLPES)),
    golpe: golpes - Math.floor(golpes) < 0.3,
  };
  const callado: Canto = { boca: 'cerrada', sostiene: false, ...ritmo };
  const i = currentLyricIndex(state, nowMs);
  const texto = i < 0 ? '' : letra.lines[i].text.trim();
  // Sin letras no hay nada que cantar (un renglón vacío o una nota musical)
  if (!/\p{L}/u.test(texto)) return callado;
  const inicio = letra.lines[i].timeMs ?? 0;
  const va = pos - inicio;
  const tope = TOPE_MS.base + TOPE_MS.porPalabra * texto.split(/\s+/).length;
  const dura = Math.min(tope, (letra.lines[i + 1]?.timeMs ?? Infinity) - inicio);
  if (va < 0 || va >= dura) return callado;
  if (ultimo?.texto !== texto || ultimo.dura !== dura)
    ultimo = { texto, dura, silabas: repartir(silabasDe(texto), dura) };
  return { ...bocaEn(ultimo.silabas, va), ...ritmo };
}

/**
 * Si la canción es de las que el guía silba (instrumental, sin letra o con letra sin tiempos), contando sus respiros.
 * Mientras la letra viene en camino, todavía no.
 */
export function guiaDeSilbido(state: MusicState): boolean {
  if (!isMusicPlaying(state)) return false;
  const letra = lyricsStatus(state);
  return letra !== 'loading' && !(letra === 'ready' && currentLyrics(state)?.synced);
}

/**
 * Si el guía silba ahora: en una canción de silbido, por frases con su respiro.
 */
export function guiaSilba(state: MusicState, nowMs = Date.now()): boolean {
  if (!guiaDeSilbido(state)) return false;
  return playbackPositionMs(state, nowMs) % (SILBIDO_MS.frase + SILBIDO_MS.aire) < SILBIDO_MS.frase;
}
