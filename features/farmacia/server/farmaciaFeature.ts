/**
 * The pharmacy room (features/farmacia): the PharmaVibe app's medicine cabinet, read only, for the room's furniture,
 * its panel (cabinet, today's intakes, shopping) and the HQ's "what's coming". The shopping rows go up to the HQ list
 * only when the owner presses the button, never on their own.
 *
 * Read from seeded data or the Firestore emulator (fuentes.ts); with neither set, the room shows "not connected".
 */
import type { ConnectionInfo, FarmaciaAviso, FarmaciaStatus } from '../../../core/src/messages.js';
import type { FeatureClient, ServerFeature } from '../../../server/src/serverFeature.js';
import { mismoTitulo } from '../../mando/core/proyectos.js';
import { diaDe } from '../core/botiquin.js';
import { FARMACIA_LEER_MS, FARMACIA_RELOJ_MS, LOG_PREFIX, ORIGEN_LISTA } from './constants.js';
import {
  armarBotiquin,
  type Botiquin,
  desdeTomas,
  type Lectura,
  tituloLista,
} from './farmaciaDatos.js';
import { FuenteError, type FuenteFarmacia } from './fuentes.js';

const MESSAGES = ['refreshFarmacia', 'subirFarmaciaCompras'] as const;

/** The part of the HQ list (features/mando/server/mandoLista.ts) the pharmacy uses. */
export interface ListaHQ {
  subir(s: {
    titulo: string;
    texto: string;
    origen: string;
  }): Promise<'creada' | 'yaEstaba' | 'sinLista' | 'error'>;
  tareas(): readonly { titulo: string; marca?: { o: string } }[];
  estado(): { aviso?: string };
}

export interface FarmaciaFeatureOptions {
  /** Where the cabinet is read from; null: nothing set up ("not connected"). Made once, by cli.ts. */
  fuente: FuenteFarmacia | null;
  /** The HQ list, if this office has one (looked up when needed: the HQ is made after the pharmacy). */
  lista?: () => ListaHQ | undefined;
  /** The cabinet changed: the HQ shows its notices again. */
  onAvisos?: () => void;
  /** false: no reads on a timer (tests). */
  timers?: boolean;
  now?: () => number;
}

export function createFarmaciaFeature(opts: FarmaciaFeatureOptions): ServerFeature & {
  leer(): Promise<void>;
  status(): FarmaciaStatus;
  /** What the HQ shows; null when the cabinet isn't read (not connected, failing, not read yet) or is the demo. */
  avisosHQ(): FarmaciaAviso[] | null;
  subirCompras(): Promise<void>;
} {
  const now = opts.now ?? Date.now;
  const clients = new Set<FeatureClient>();
  let lectura: Lectura | undefined;
  let botiquin: Botiquin | undefined;
  let estado: FarmaciaStatus['estado'] = opts.fuente ? 'cargando' : 'sinConectar';
  let detalle: string | undefined;
  let leida: number | undefined;
  let aviso: string | undefined;
  let corriendo: Promise<void> | undefined;
  let firmaAvisos = '';

  function rehacer(): void {
    botiquin = lectura ? armarBotiquin(lectura, now()) : undefined;
  }

  function status(): FarmaciaStatus {
    const lista = opts.lista?.();
    const enLista = (titulo: string) =>
      !!lista?.tareas().some((t) => t.marca?.o === ORIGEN_LISTA && mismoTitulo(t.titulo, titulo));
    const b = estado === 'ok' ? botiquin : undefined;
    return {
      type: 'farmaciaStatus',
      estado,
      ...(opts.fuente ? { fuente: opts.fuente.tipo } : {}),
      ...(detalle && estado === 'error' ? { detalle } : {}),
      ...(leida ? { leida: new Date(leida).toISOString() } : {}),
      ...(b?.ultimoCambio ? { ultimoCambio: b.ultimoCambio } : {}),
      hoy: diaDe(now()),
      ...(b?.dueno ? { dueno: b.dueno } : {}),
      meds: b?.meds ?? [],
      tomas: b?.tomas ?? [],
      compras: (b?.compras ?? []).map((c) => ({ ...c, enLista: enLista(tituloLista(c)) })),
      avisos: b?.avisos ?? [],
      cuarto: b?.cuarto ?? {
        anaqueles: { dueno: 'lleno', mascotas: 'lleno', casa: 'lleno' },
        alerta: false,
        semana: ['nada', 'nada', 'nada', 'nada', 'nada', 'nada', 'nada'],
        porComprar: 0,
        tomaPendiente: false,
        mascotaPendiente: false,
      },
      lista: !!lista,
      ...(aviso ? { aviso } : {}),
    };
  }

  const send = (c: FeatureClient) => c.send(status() as unknown as Record<string, unknown>);
  function broadcast(): void {
    for (const c of clients) send(c);
    // The HQ only hears about it when its rows would change
    const firma = JSON.stringify(avisosHQ());
    if (firma !== firmaAvisos) {
      firmaAvisos = firma;
      opts.onAvisos?.();
    }
  }

  function avisosHQ(): FarmaciaAviso[] | null {
    // The demo's doses are made up: in the HQ they would light its warning for nothing
    return estado === 'ok' && botiquin && !opts.fuente?.ejemplo ? botiquin.avisos : null;
  }

  async function leerAhora(): Promise<void> {
    const f = opts.fuente;
    if (!f) return;
    try {
      const desde = desdeTomas(now());
      const [
        medsHogar,
        medsPropios,
        tomasHogar,
        tomasPropias,
        comprasHogar,
        comprasPropias,
        miembros,
      ] = await Promise.all([
        f.hogar('medications'),
        f.propio('medications'),
        f.hogar('intakes', desde),
        f.propio('intakes', desde),
        f.hogar('shopping'),
        f.propio('shopping'),
        f.miembros(),
      ]);
      lectura = {
        dueno: f.dueno,
        medsHogar,
        medsPropios,
        tomasHogar,
        tomasPropias,
        comprasHogar,
        comprasPropias,
        miembros,
      };
      rehacer();
      estado = 'ok';
      detalle = undefined;
      leida = now();
    } catch (err) {
      estado = 'error';
      detalle =
        err instanceof FuenteError
          ? err.message
          : 'No pude leer el botiquín; reviso otra vez en un minuto.';
      console.warn(`${LOG_PREFIX} No pude leer el botiquín:`, (err as Error).message);
    }
    broadcast();
  }

  function leer(): Promise<void> {
    if (!corriendo)
      corriendo = leerAhora().finally(() => {
        corriendo = undefined;
      });
    return corriendo;
  }

  async function subirCompras(): Promise<void> {
    const lista = opts.lista?.();
    const pendientes = (botiquin?.compras ?? []).filter((c) => !c.comprado);
    if (!lista) aviso = 'La Lista del HQ no está en esta oficina.';
    else if (estado !== 'ok' || pendientes.length === 0) aviso = 'No hay nada por comprar.';
    else {
      let nuevas = 0;
      let ya = 0;
      let fallo: string | undefined;
      for (const c of pendientes) {
        const texto = [c.detalle, c.nota].filter(Boolean).join(' · ') || 'De la farmacia.';
        const r = await lista.subir({ titulo: tituloLista(c), texto, origen: ORIGEN_LISTA });
        if (r === 'creada') nuevas++;
        else if (r === 'yaEstaba') ya++;
        else {
          fallo =
            r === 'sinLista'
              ? 'La Lista no está disponible ahora: revisa la conexión con Google en el HQ.'
              : (lista.estado().aviso ?? 'No pude subirlo a la Lista.');
          break;
        }
      }
      aviso =
        fallo ??
        (nuevas === 0
          ? 'Ya estaban todas en la Lista.'
          : `Subí ${nuevas === 1 ? '1 cosa' : `${nuevas} cosas`} a la Lista${ya ? ` (${ya} ya estaban)` : ''}.`);
    }
    broadcast();
  }

  let lecturas: ReturnType<typeof setInterval> | undefined;
  let reloj: ReturnType<typeof setInterval> | undefined;
  if (opts.timers !== false && opts.fuente) {
    const primera = setTimeout(() => void leer(), 1500);
    primera.unref?.();
    lecturas = setInterval(() => {
      if (clients.size > 0) void leer();
    }, FARMACIA_LEER_MS);
    lecturas.unref?.();
    // Late intakes and "today" move with the clock, not with the data
    reloj = setInterval(() => {
      if (!lectura) return;
      rehacer();
      broadcast();
    }, FARMACIA_RELOJ_MS);
    reloj.unref?.();
  }

  return {
    name: 'farmacia',
    leer,
    status,
    avisosHQ,
    subirCompras,

    connect(client) {
      if (!client.privileged) return () => {};
      clients.add(client);
      return () => clients.delete(client);
    },

    handleClientMessage(msg, client) {
      if (msg.type === 'webviewReady') {
        if (client.privileged) send(client);
        return false; // the core handler still runs
      }
      if (!(MESSAGES as readonly string[]).includes(String(msg.type))) return false;
      if (!client.privileged) {
        console.warn(`${LOG_PREFIX} Ignorando ${String(msg.type)} de un cliente sin token.`);
        return true;
      }
      if (msg.type === 'refreshFarmacia') void leer();
      else void subirCompras();
      return true;
    },

    connections(): ConnectionInfo[] {
      if (!opts.fuente) return [];
      return [
        {
          id: 'farmacia',
          name:
            opts.fuente.tipo === 'emulador'
              ? 'Farmacia (emulador de Firestore)'
              : 'Farmacia (datos de ejemplo)',
          feature: 'Farmacia',
          purpose: 'Lee el botiquín de la app PharmaVibe, solo lectura',
          auth: opts.fuente.tipo === 'emulador' ? 'Emulador local, sin llave' : 'Ninguna',
          state: estado === 'ok' ? 'ok' : estado === 'error' ? 'warn' : 'off',
          detail:
            estado === 'ok' ? 'Funcionando' : estado === 'error' ? (detalle ?? 'Falla') : 'Leyendo',
          ...(leida ? { lastUsedAt: new Date(leida).toISOString() } : {}),
        },
      ];
    },

    dispose() {
      if (lecturas) clearInterval(lecturas);
      if (reloj) clearInterval(reloj);
    },
  };
}
