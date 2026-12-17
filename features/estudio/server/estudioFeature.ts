import * as os from 'os';
import * as path from 'path';

import type {
  ConnectionInfo,
  EstudioPendiente,
  EstudioStatus,
  EstudioTrabajo,
} from '../../../core/src/messages.js';
import type { FeatureClient, ServerFeature } from '../../../server/src/serverFeature.js';
import { mismoTitulo, origenProyecto } from '../../mando/core/proyectos.js';
import { MANDO_TITLE_MAX } from '../../mando/server/constants.js';
import { createCatalogo } from './catalogo.js';
import {
  ESTUDIO_DATA_FILE,
  ESTUDIO_PLAN_ITEMS_SENT,
  ESTUDIO_QUESTIONS_SENT,
  LOG_PREFIX,
} from './constants.js';
import { type LecturaEstudio, leerAjustesEstudio, leerEstudio } from './lector.js';

const MESSAGES = ['refreshEstudio', 'subirEstudioPendiente'] as const;

/** The HQ list, as the studio uses it (features/mando's lista): upload an item, and what is there already. */
export interface ListaDelHQ {
  subir(s: {
    titulo: string;
    texto: string;
    origen: string;
  }): Promise<'creada' | 'yaEstaba' | 'sinLista' | 'error'>;
  tareas(): readonly { titulo: string; marca?: { o?: string } }[];
  estado(): { aviso?: string };
  /** Reads the list again (whether an item is there already depends on it). */
  sincronizar?(): Promise<void>;
}

export interface EstudioFeatureOptions {
  /** ~/.pixel-agents/estudio.json (its ajustes). */
  dataFile?: string;
  /** The HQ list; without it, "Subir a la Lista" says the list isn't there. */
  lista?: ListaDelHQ;
  now?: () => number;
  /** The office token the catalog's thumbnail and video routes ask for. */
  officeToken?: () => string | null;
  /** Read once shortly after start (default true); tests turn it off. */
  timers?: boolean;
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** A title the list accepts: spaces collapsed and cut to its longest. */
const titulo = (t: string): string => {
  const s = t.replace(/\s+/g, ' ').trim();
  return s.length > MANDO_TITLE_MAX ? `${s.slice(0, MANDO_TITLE_MAX - 1)}…` : s;
};

/**
 * The video studio on the ground floor: reads a local video project (its work orders, exported videos, open
 * questions, plan and unused recordings) when its panel opens or "Actualizar" is pressed, never by itself afterwards,
 * and never writes to it. Its items go up to the HQ list with the origin `proyecto:<folder>`, never twice.
 */
export function createEstudioFeature(opts: EstudioFeatureOptions = {}): ServerFeature & {
  leer(): Promise<void>;
  estado(): EstudioStatus;
} {
  const dataFile = opts.dataFile ?? path.join(os.homedir(), '.pixel-agents', ESTUDIO_DATA_FILE);
  const now = opts.now ?? Date.now;
  const clients = new Set<FeatureClient>();
  let lectura: LecturaEstudio | undefined;
  let leida: string | undefined;
  let aviso: string | undefined;
  let corriendo: Promise<void> | undefined;
  const catalogo = createCatalogo({
    ajustes: () => leerAjustesEstudio(dataFile),
    officeToken: opts.officeToken,
  });

  const enLista = (origen: string, t: string): boolean =>
    !!opts.lista?.tareas().some((x) => x.marca?.o === origen && mismoTitulo(x.titulo, t));

  function estado(): EstudioStatus {
    const aj = leerAjustesEstudio(dataFile);
    const out: EstudioStatus = {
      type: 'estudioStatus',
      estado: !aj.carpeta ? 'sinAjustes' : lectura ? lectura.estado : 'cargando',
      rotulo: aj.rotulo,
      trabajos: [],
      salidas: [],
      videos: 0,
    };
    if (aj.carpeta) out.carpeta = aj.carpeta;
    if (aj.canal) out.canal = aj.canal;
    if (leida) out.leida = leida;
    if (aviso) out.aviso = aviso;
    // A read of another folder (the settings changed since) doesn't count
    if (!lectura || lectura.estado !== 'ok' || !aj.carpeta) return out;
    const origen = origenProyecto(lectura.nombre ?? '');
    const pendiente = (p: { clave: string; texto: string }): EstudioPendiente =>
      enLista(origen, titulo(p.texto))
        ? { ...p, subido: true }
        : { clave: p.clave, texto: p.texto };
    const videosDe = new Map(lectura.salidas.map((s) => [s.carpeta, s.videos]));
    out.trabajos = lectura.trabajos.map((t): EstudioTrabajo => {
      const x: EstudioTrabajo = {
        clave: t.clave,
        carpeta: t.carpeta,
        etapa: t.etapa,
        modificado: t.modificado,
        totalPreguntas: t.preguntas.length,
        preguntas: t.preguntas.slice(0, ESTUDIO_QUESTIONS_SENT).map(pendiente),
      };
      const v = videosDe.get(t.carpeta);
      if (v) x.videos = v;
      return x;
    });
    out.salidas = lectura.salidas;
    out.videos = lectura.videos;
    const enCurso =
      lectura.trabajos.find((t) => t.etapa === 'enCurso') ??
      lectura.trabajos.find((t) => t.etapa === 'pedido');
    if (enCurso) out.enCurso = enCurso.clave;
    if (lectura.grabaciones) out.grabaciones = lectura.grabaciones;
    if (lectura.plan)
      out.plan = {
        archivo: lectura.plan.archivo,
        total: lectura.plan.pendientes.length,
        pendientes: lectura.plan.pendientes.slice(0, ESTUDIO_PLAN_ITEMS_SENT).map(pendiente),
      };
    if (lectura.recortado) out.recortado = true;
    return out;
  }

  const broadcast = () => {
    const s = estado() as unknown as Record<string, unknown>;
    for (const c of clients) c.send(s);
  };

  async function leerAhora(): Promise<void> {
    try {
      lectura = await leerEstudio(leerAjustesEstudio(dataFile));
    } catch (err) {
      console.warn(`${LOG_PREFIX} No pude leer el proyecto:`, (err as Error).message);
      lectura = { estado: 'falta', trabajos: [], salidas: [], videos: 0, recortado: false };
    }
    leida = new Date(now()).toISOString();
    broadcast();
  }

  function leer(): Promise<void> {
    if (!corriendo)
      corriendo = leerAhora().finally(() => {
        corriendo = undefined;
      });
    return corriendo;
  }

  /** What uploading this item writes; undefined if the last read doesn't have it. */
  function subida(clave: string): { titulo: string; texto: string; origen: string } | undefined {
    if (!lectura?.nombre) return undefined;
    const origen = origenProyecto(lectura.nombre);
    const p = lectura.plan?.pendientes.find((x) => x.clave === clave);
    if (p && lectura.plan)
      return {
        titulo: titulo(p.texto),
        texto: `Del plan del estudio (${lectura.plan.archivo}).`,
        origen,
      };
    for (const t of lectura.trabajos) {
      const q = t.preguntas.find((x) => x.clave === clave);
      if (q)
        return {
          titulo: titulo(q.texto),
          texto: `Pregunta de ${t.carpeta} (${q.archivo}).`,
          origen,
        };
    }
    return undefined;
  }

  async function subir(clave: string): Promise<void> {
    const s = subida(clave);
    if (!s)
      aviso = 'Ese pendiente cambió desde la última lectura: actualiza y vuelve a intentarlo.';
    else if (!opts.lista) aviso = 'La Lista del HQ no está en esta oficina.';
    else {
      const r = await opts.lista.subir(s);
      aviso =
        r === 'creada'
          ? `Subí «${s.titulo}» a la Lista.`
          : r === 'yaEstaba'
            ? `«${s.titulo}» ya estaba en la Lista.`
            : r === 'sinLista'
              ? 'La Lista no está disponible ahora: revisa la conexión con Google en el HQ.'
              : (opts.lista.estado().aviso ?? 'No pude subirlo a la Lista.');
    }
    broadcast();
  }

  let first: ReturnType<typeof setTimeout> | undefined;
  if (opts.timers !== false) {
    // Once at start, so the room's furniture shows something; then only when asked
    first = setTimeout(() => void leer(), 4000);
    first.unref?.();
  }

  return {
    name: 'estudio',
    registerRoutes: catalogo.registerRoutes,
    leer,
    estado,

    /** The studio's project folder on the connections board (features/conexiones). */
    connections(): ConnectionInfo[] {
      const aj = leerAjustesEstudio(dataFile);
      const e = estado();
      const state: ConnectionInfo['state'] =
        e.estado === 'ok'
          ? 'ok'
          : e.estado === 'sinAjustes' || e.estado === 'falta'
            ? 'off'
            : 'warn';
      const detail =
        e.estado === 'ok'
          ? `${e.trabajos.length} encargos, ${e.videos} videos`
          : e.estado === 'sinAjustes'
            ? 'Falta poner la carpeta del proyecto'
            : e.estado === 'falta'
              ? 'No encuentro la carpeta del proyecto'
              : 'Todavía no se lee';
      return [
        {
          id: 'estudio',
          name: 'Carpeta del estudio',
          feature: 'Estudio',
          purpose: 'El proyecto de videos que lee el estudio de la planta baja',
          auth: aj.carpeta ? 'Una carpeta de esta computadora (solo lectura)' : 'Ninguna',
          state,
          detail,
        },
      ];
    },

    connect(client) {
      if (!client.privileged) return () => {};
      clients.add(client);
      return () => clients.delete(client);
    },

    handleClientMessage(msg, client) {
      if (msg.type === 'webviewReady') {
        if (client.privileged) client.send(estado() as unknown as Record<string, unknown>);
        return false; // webviewReady is everyone's
      }
      if (!(MESSAGES as readonly string[]).includes(str(msg.type))) return false;
      if (!client.privileged) {
        console.warn(`${LOG_PREFIX} Ignorando ${str(msg.type)} de un cliente sin token.`);
        return true;
      }
      if (msg.type === 'refreshEstudio') {
        aviso = undefined;
        void Promise.all([leer(), opts.lista?.sincronizar?.()]).then(broadcast, broadcast);
      } else if (msg.type === 'subirEstudioPendiente' && str(msg.clave)) void subir(str(msg.clave));
      return true;
    },

    dispose() {
      if (first) clearTimeout(first);
    },
  };
}
