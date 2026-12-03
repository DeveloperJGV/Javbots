import type {
  AgendaStatus,
  MandoLista,
  MandoProyectos,
  MandoQueViene,
  MandoTaller,
  TableroConexiones,
} from '../../../../core/src/messages.js';
import { conteo } from '../../../conexiones/webview/connectionsText.js';
import {
  MANDO_CONSOLE_AGENDA,
  MANDO_CONSOLE_CONEXIONES,
  MANDO_CONSOLE_LISTA,
  MANDO_CONSOLE_PROYECTOS,
  MANDO_CONSOLE_QUE_VIENE,
  MANDO_CONSOLE_TALLER,
} from '../constants.js';

/**
 * Lo que enseña cada consola del Puente: un número (sus cuadritos encendidos) y si hay algo que atender (su punto
 * magenta). Lo mismo dice su letrero al pasar el mouse. Solo cuenta: el texto de cada cosa se ve en su pestaña.
 */

export type RolConsola = 'lista' | 'queViene' | 'proyectos' | 'conexiones' | 'taller' | 'agenda';

/** Las seis consolas en el orden de la maqueta (CONS): a la izquierda Lista, Qué viene y Proyectos (el cuarto de
 *  Proyectos queda de ese lado); a la derecha Conexiones, Taller (su cuarto queda de ese lado) y Agenda (su puerta). */
export const CONSOLAS: readonly { rol: RolConsola; tipo: string; nombre: string }[] = [
  { rol: 'lista', tipo: MANDO_CONSOLE_LISTA, nombre: 'Lista' },
  { rol: 'queViene', tipo: MANDO_CONSOLE_QUE_VIENE, nombre: 'Qué viene' },
  { rol: 'proyectos', tipo: MANDO_CONSOLE_PROYECTOS, nombre: 'Proyectos' },
  { rol: 'conexiones', tipo: MANDO_CONSOLE_CONEXIONES, nombre: 'Conexiones' },
  { rol: 'taller', tipo: MANDO_CONSOLE_TALLER, nombre: 'Taller' },
  { rol: 'agenda', tipo: MANDO_CONSOLE_AGENDA, nombre: 'Agenda' },
];

export interface DatoConsola {
  /** Cuántas cosas (null: aún no se sabe, o la parte no está lista). */
  n: number | null;
  alerta: boolean;
  /** Lo que dice su letrero. */
  texto: string;
}

export interface FuentesPuente {
  lista?: MandoLista;
  queViene?: MandoQueViene;
  proyectos?: MandoProyectos;
  taller?: MandoTaller;
  tablero?: TableroConexiones;
  agenda?: AgendaStatus;
  /** Hoy, en la hora de la oficina (AAAA-MM-DD). */
  hoy: string;
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** El día local de una fecha u hora ISO (los de todo el día ya vienen como AAAA-MM-DD). */
function diaLocal(iso: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const dd = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}`;
}

/** Hoy en la hora de la oficina. */
export function hoyLocal(ahora: Date = new Date()): string {
  return diaLocal(ahora.toISOString());
}

/** El dato de una consola. */
export function datoConsola(rol: RolConsola, f: FuentesPuente): DatoConsola {
  switch (rol) {
    case 'lista': {
      const l = f.lista;
      if (l?.estado !== 'ok') return { n: null, alerta: false, texto: 'Lista' };
      const pend = l.tareas.filter((t) => !t.hecha && !!t.due && t.due.slice(0, 10) <= l.hoy);
      const vencidas = pend.filter((t) => (t.due as string).slice(0, 10) < l.hoy).length;
      const hoy = pend.length - vencidas;
      return {
        n: pend.length,
        alerta: vencidas > 0,
        texto: `Lista: ${plural(hoy, 'para hoy', 'para hoy')}${vencidas ? `, ${plural(vencidas, 'vencida', 'vencidas')}` : ''}`,
      };
    }
    case 'queViene': {
      const q = f.queViene;
      if (q?.estado !== 'ok') return { n: null, alerta: false, texto: 'Qué viene' };
      const n = q.renglones.filter((r) => r.dia === q.hoy).length;
      return { n, alerta: false, texto: `Qué viene: ${plural(n, 'cosa hoy', 'cosas hoy')}` };
    }
    case 'proyectos': {
      const p = f.proyectos;
      if (p?.estado !== 'ok') return { n: null, alerta: false, texto: 'Proyectos' };
      const n = p.proyectos.filter((x) => x.total > 0).length;
      return {
        n,
        alerta: false,
        texto: `Proyectos: ${plural(n, 'con pendientes', 'con pendientes')}`,
      };
    }
    case 'taller': {
      const t = f.taller;
      if (!t || t.estado === 'roto' || t.estado === 'versionMayor')
        return { n: null, alerta: false, texto: 'Taller' };
      const n = t.aparatos.filter((a) => a.estado === 'por-probar').length;
      return { n, alerta: false, texto: `Taller: ${plural(n, 'por probar', 'por probar')}` };
    }
    case 'conexiones': {
      if (!f.tablero) return { n: null, alerta: false, texto: 'Conexiones' };
      const c = conteo(f.tablero.piezas);
      const partes = [`${c.rojo} en rojo`, `${c.amarillo} en amarillo`];
      return {
        n: c.rojo + c.amarillo,
        alerta: c.rojo > 0,
        texto: `Conexiones: ${partes.join(', ')}`,
      };
    }
    case 'agenda': {
      const a = f.agenda;
      if (!a?.connected) return { n: null, alerta: false, texto: 'Agenda' };
      const n = a.items.filter((i) => !!i.start && diaLocal(i.start) === f.hoy).length;
      return { n, alerta: false, texto: `Agenda: ${plural(n, 'cosa hoy', 'cosas hoy')}` };
    }
  }
}
