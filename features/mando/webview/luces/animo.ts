import type { MandoLista, MandoQueViene } from '../../../../core/src/messages.js';
import {
  ANIMO_SEC,
  COMPAS_BPM,
  COMPAS_RANGO,
  FARO,
  RESPIRO_SEC,
  TRABAJO_LLENO,
  URGENTE_MIN,
} from '../constants.js';
import type { AgenteResumen } from '../personajes/estados.js';

/**
 * El ánimo de las luces del HQ, sin dibujar nada: qué pasa en la oficina (agentes, lista, qué viene, música) y cómo
 * se pasa de un estado a otro sin saltos. El dibujo está en fuentes.ts (dónde hay luz) y pintar.ts.
 */

export type Alerta = 'no' | 'ambar' | 'roja';

export interface PistaLuces {
  isPaused: boolean;
  positionMs: number;
  durationMs: number;
  /** Golpes por minuto, si el reproductor los sabe. */
  tempo?: number;
  /** Cuándo llegó el dato (ms). */
  receivedAt: number;
}

const dd = (n: number) => String(n).padStart(2, '0');
const dia = (d: Date) => `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}`;
/** HH:MM en minutos del día, o null. */
function minutos(hora: string | undefined): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(hora ?? '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/**
 * La alerta del cuarto. Roja: algo de la lista ya venció (otro día, o hoy con su hora pasada). Ámbar: algo de hoy está
 * por empezar o en curso. Se quita sola al palomearlo, moverlo de día o cuando pasa su hora.
 */
export function alertaDe(
  lista: MandoLista | undefined,
  queViene: MandoQueViene | undefined,
  ahora: Date,
): Alerta {
  const hoy = dia(ahora);
  const min = ahora.getHours() * 60 + ahora.getMinutes();
  let urgente = false;
  if (lista?.estado === 'ok')
    for (const t of lista.tareas) {
      const due = t.due?.slice(0, 10);
      if (t.hecha || !due || due > hoy) continue;
      if (due < hoy) return 'roja';
      const h = minutos(t.h);
      if (h === null) continue;
      if (min > h) return 'roja';
      if (min >= h - URGENTE_MIN.antes) urgente = true;
    }
  if (queViene?.estado === 'ok')
    for (const r of queViene.renglones) {
      const h = r.dia === hoy ? minutos(r.hora) : null;
      if (h === null) continue;
      let fin = minutos(r.horaFin) ?? h + URGENTE_MIN.despues;
      // Acaba después de la medianoche
      if (fin < h) fin += 24 * 60;
      if (min >= h - URGENTE_MIN.antes && min <= fin) urgente = true;
    }
  return urgente ? 'ambar' : 'no';
}

/** Qué tanto se trabaja en la oficina: 0 en calma, 1 a todo lo que da. */
export function trabajoDe(agentes: readonly AgenteResumen[]): number {
  let n = 0;
  for (const a of agentes) if (a.activo) n += 1 + a.subagentes / 2;
  return n > 0 ? Math.min(1, 0.4 + (0.6 * (n - 1)) / (TRABAJO_LLENO - 1)) : 0;
}

/** Golpes por minuto con que late la luz: los de la canción, llevados a un ritmo que no canse la vista. */
export function bpmLuz(tempo: number | undefined): number {
  let bpm = tempo && Number.isFinite(tempo) && tempo > 0 ? tempo : COMPAS_BPM;
  while (bpm > COMPAS_RANGO.max) bpm /= 2;
  while (bpm < COMPAS_RANGO.min) bpm *= 2;
  return bpm;
}

/** En qué parte del golpe va la canción (0 a 1), o null si no suena nada. */
export function faseCompas(pista: PistaLuces | undefined, ahoraMs: number): number | null {
  if (!pista || pista.isPaused) return null;
  const pos = pista.positionMs + Math.max(0, ahoraMs - pista.receivedAt);
  // Se acabó y nadie avisó de otra: no sigue latiendo
  if (pista.durationMs > 0 && pos > pista.durationMs + 3000) return null;
  const golpes = (pos / 60000) * bpmLuz(pista.tempo);
  return golpes - Math.floor(golpes);
}

/** El brillo de un golpe: sube rápido (sin destello) y baja suave. */
export function golpe(fase: number): number {
  return fase < 0.12 ? fase / 0.12 : Math.pow(1 - (fase - 0.12) / 0.88, 2);
}

export interface MetaAnimo {
  trabajo: number;
  alerta: Alerta;
  /** Fase del compás, o null sin música. */
  compas: number | null;
}

export interface Animo {
  /** 0 a 1, ya suavizados. */
  trabajo: number;
  alerta: number;
  /** 0 = ámbar, 1 = roja. */
  rojo: number;
  musica: number;
  /** La respiración del cuarto, 0 a 1 (con música, el golpe de la canción). */
  latido: number;
  /** La onda que sale del tubo: 0 junto a él, 1 en los muros. */
  onda: number;
  /** El ángulo de la luz de aviso (radianes). */
  faro: number;
  /** Segundos animados (quieto con el movimiento reducido). */
  t: number;
  /** Cuánto se ha movido el tren de luces del piso y los datos (segundos que corren más aprisa con trabajo). */
  marcha: number;
}

const ALTO_QUIETO = 0.6;

/** Lleva el ánimo del cuarto de un cuadro al siguiente. */
export class AnimoLuces {
  private trabajo = 0;
  private alerta = 0;
  private rojo = 0;
  private musica = 0;
  private respiro = 0;
  private faro = 0;
  private t = 0;
  private marcha = 0;
  private compas = 0;
  private arrancado = false;

  avanzar(meta: MetaAnimo, dt: number, quieto = false): Animo {
    const hacia = (v: number, a: number, sec: number) =>
      quieto || !this.arrancado ? a : v + (a - v) * (1 - Math.exp(-dt / sec));
    const hay = meta.alerta !== 'no';
    // El color de la alerta solo cambia mientras hay una: al irse se apaga con el que tenía
    if (hay) {
      const rojo = meta.alerta === 'roja' ? 1 : 0;
      this.rojo = this.alerta < 0.02 ? rojo : hacia(this.rojo, rojo, ANIMO_SEC.alerta);
    }
    this.trabajo = hacia(this.trabajo, meta.trabajo, ANIMO_SEC.trabajo);
    this.alerta = hacia(this.alerta, hay ? 1 : 0, ANIMO_SEC.alerta);
    this.musica = hacia(this.musica, meta.compas === null ? 0 : 1, ANIMO_SEC.musica);
    this.arrancado = true;
    if (meta.compas !== null) this.compas = meta.compas;
    if (!quieto) {
      const periodo = RESPIRO_SEC.calma + (RESPIRO_SEC.trabajo - RESPIRO_SEC.calma) * this.trabajo;
      this.respiro = (this.respiro + dt / periodo) % 1;
      this.faro = (this.faro + (dt / FARO.vueltaSec) * Math.PI * 2) % (Math.PI * 2);
      this.t += dt;
      this.marcha += dt * (1 + 1.6 * this.trabajo);
    }
    const calma = 0.5 - 0.5 * Math.cos(this.respiro * Math.PI * 2);
    const latido = quieto ? ALTO_QUIETO : calma + (golpe(this.compas) - calma) * this.musica;
    return {
      trabajo: this.trabajo,
      alerta: this.alerta,
      rojo: this.rojo,
      musica: this.musica,
      latido,
      onda: quieto ? 0 : this.musica > 0.5 ? this.compas : this.respiro,
      faro: this.faro,
      t: this.t,
      marcha: this.marcha,
    };
  }
}
