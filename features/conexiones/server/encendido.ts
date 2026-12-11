/**
 * The start-up walk to the other machine (features/conexiones, view «Encendido»): Tailscale on both, SSH into the
 * other one, herdr linking the two, the shared keyboard (Deskflow). Each check only reads (a status command with a
 * short time limit, a config file, a TCP knock) and says what is missing and how to fix it, with the data it found.
 * Names, addresses and ids come from mando.json or from what the commands answer: nothing personal lives here.
 */

import { execFile } from 'child_process';
import * as fs from 'fs';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';

import type { ConnectionState } from '../../../core/src/messages.js';
import { herdrBins } from '../../herdr/server/constants.js';
import type { Resultado } from './comprobaciones.js';

/**
 * A check's light, its line, the guide's step to do now and, when something is missing, how to fix it here. `falla`
 * says which machine has the problem when it isn't the one the row's direction points at (this one for what goes out,
 * the other one for what comes back).
 */
export type ResultadoEncendido = Resultado & { arreglo?: string[]; falla?: 'esta' | 'otra' };

/** What the walk needs to know about the other machine (mando.json → ajustes.otraOficina). */
export interface ObjetivoOtra {
  /** Its name on the board (`nombre`). */
  nombre: string;
  /** Where its office listens (`host`), or null. */
  host: string | null;
  /** How SSH reaches it (`ssh`: an alias of ~/.ssh/config or a host; `host` when unset), or null. */
  ssh: string | null;
  /** Its name in Tailscale and herdr (`maquina`; the ssh alias or the host when unset), or null. */
  maquina: string | null;
  /** This office's name (`estaOficina`), to find this machine in the other one's herdr. */
  esta: string;
}

/** The walk's rows. herdr has one per direction: from here to the other machine, and back. */
export interface Encendido {
  tailscale: ResultadoEncendido;
  ssh: ResultadoEncendido;
  herdr: ResultadoEncendido;
  herdrVuelta: ResultadoEncendido;
  teclado: ResultadoEncendido;
}

/** What a command gave: its output, or why it didn't run. */
export interface Salida {
  ok: boolean;
  salida: string;
  error: string;
  /** The program isn't on this machine. */
  noExiste?: boolean;
  /** It didn't finish in time (and was stopped). */
  tarde?: boolean;
  /** Its exit code, when it ran and failed (ssh uses 255 for its own failures). */
  codigo?: number;
}

/** The machine as the checks see it: tests pass a fake one. */
export interface Sistema {
  plataforma: NodeJS.Platform;
  /** Runs a program (no shell) with a time limit; tries each binary until one exists. */
  ejecutar(bins: string[], args: string[], ms: number): Promise<Salida>;
  /** Opens and closes a TCP connection: null when it answered, else the reason. */
  tocar(host: string, puerto: number, ms: number): Promise<string | null>;
  /** A text file, or null. */
  leer(file: string): string | null;
  home: string;
  env: NodeJS.ProcessEnv;
  hostname: string;
  ahora(): number;
}

/** Longest a status command waits; SSH gets its own (it dials out). */
const CMD_MS = 4_000;
const SSH_MS = 8_000;
const SSH_CONNECT_S = 5;
/** SSH that answers slower than this is yellow: it works, but something is off. */
const SSH_LENTO_MS = 3_000;
const DESKFLOW_PUERTO = 24_800;
const KNOCK_MS = 2_500;

/** A name SSH and herdr may get as an argument: no spaces, no leading dash, nothing a shell would read. */
const NOMBRE_OK = /^[A-Za-z0-9_][A-Za-z0-9._@:[\]-]{0,252}$/;
export const nombreSeguro = (v: string | null | undefined): string | null =>
  v && NOMBRE_OK.test(v) ? v : null;

/** 10.x, 172.16–31.x, 192.168.x, 169.254.x: a home network's address, which the router may change. */
export function esIpLocal(host: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(host.trim());
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  return (
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254)
  );
}

/** The same machine under different spellings: lower case, without the domain. */
const corto = (v: string): string => v.trim().toLowerCase().replace(/\.$/, '').split('.')[0] ?? '';

function candidatos(o: ObjetivoOtra): string[] {
  const out = new Set<string>();
  for (const v of [o.maquina, o.ssh, o.host, o.nombre]) {
    if (!v) continue;
    out.add(v.trim().toLowerCase());
    out.add(corto(v));
  }
  out.delete('');
  return [...out];
}

const peor = (a: ConnectionState, b: ConnectionState): ConnectionState => {
  const rango: Record<ConnectionState, number> = { ok: 0, idea: 0, warn: 1, off: 2 };
  return rango[b] > rango[a] ? b : a;
};

function hace(iso: string | undefined, ahora: number): string | null {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t) || t <= 0) return null;
  const min = Math.max(0, Math.round((ahora - t) / 60_000));
  if (min < 2) return 'hace un momento';
  if (min < 90) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} días`;
}

// ── Tailscale ──────────────────────────────────────────────────────────────────────────────────────────────────

/** The other machine as Tailscale knows it: its short name and its address there. */
export interface PeerTailscale {
  nombre: string;
  ip: string | null;
}

export function tailscaleBins(plataforma: NodeJS.Platform, env: NodeJS.ProcessEnv): string[] {
  if (plataforma === 'win32')
    return [
      'tailscale',
      path.join(env['ProgramFiles'] ?? 'C:\\Program Files', 'Tailscale', 'tailscale.exe'),
    ];
  if (plataforma === 'darwin')
    return [
      'tailscale',
      '/Applications/Tailscale.app/Contents/MacOS/Tailscale',
      '/opt/homebrew/bin/tailscale',
      '/usr/local/bin/tailscale',
    ];
  return ['tailscale'];
}

const abrirTailscale = (plataforma: NodeJS.Platform): string =>
  plataforma === 'darwin'
    ? 'Abre Tailscale desde la barra de menú y elige «Connect».'
    : 'Abre Tailscale (junto al reloj de la barra de tareas) y elige «Connect».';

interface TsStatus {
  BackendState?: string;
  Peer?: Record<string, PeerJson>;
  Self?: PeerJson;
}

interface PeerJson {
  HostName?: string;
  DNSName?: string;
  TailscaleIPs?: string[];
  Online?: boolean;
  LastSeen?: string;
}

/**
 * `tailscale status --json` read for the board: this machine signed in and running, and the other one among its
 * peers and online. Returns the peer found too, so the keyboard row can suggest its Tailscale name.
 */
export function leerTailscale(
  s: Salida,
  o: ObjetivoOtra,
  plataforma: NodeJS.Platform,
  ahora: number,
): ResultadoEncendido & { peer?: PeerTailscale } {
  if (s.noExiste)
    return {
      estado: 'off',
      detalle: 'Tailscale no está instalado en esta máquina',
      paso: 0,
      arreglo: ['Instala Tailscale desde tailscale.com/download y entra con tu cuenta.'],
    };
  let d: TsStatus | null = null;
  try {
    d = JSON.parse(s.salida) as TsStatus | null;
  } catch {
    d = null;
  }
  if (!d)
    return {
      estado: s.tarde ? 'warn' : 'off',
      detalle: s.tarde
        ? 'Tailscale no contestó a tiempo'
        : `Tailscale no contesta aquí${s.error ? ` (${s.error.split('\n')[0]?.slice(0, 120)})` : ''}`,
      paso: 0,
      arreglo: [abrirTailscale(plataforma)],
    };
  const estado = d.BackendState ?? '';
  if (estado === 'NeedsLogin' || estado === 'NoState')
    return {
      estado: 'off',
      detalle: 'Esta máquina no tiene sesión iniciada en Tailscale',
      paso: 0,
      arreglo: [`${abrirTailscale(plataforma)} Entra con la misma cuenta que la otra máquina.`],
    };
  if (estado !== 'Running')
    return {
      estado: 'off',
      detalle: `Tailscale está apagado en esta máquina (${estado || 'sin estado'})`,
      paso: 0,
      arreglo: [abrirTailscale(plataforma)],
    };
  const peers = Object.values(d.Peer ?? {});
  const quiero = candidatos(o);
  if (!quiero.length)
    return {
      estado: 'off',
      detalle: 'Sin configurar: falta decir cuál es la otra máquina',
      paso: 1,
      arreglo: [
        'En mando.json → ajustes.otraOficina pon "maquina" con su nombre en Tailscale (o "ssh" / "host").',
      ],
    };
  const p = peers.find((x) => {
    const nombres = [x.HostName ?? '', x.DNSName ?? '', ...(x.TailscaleIPs ?? [])]
      .filter(Boolean)
      .flatMap((v) => [v.toLowerCase().replace(/\.$/, ''), corto(v)]);
    return nombres.some((n) => quiero.includes(n));
  });
  if (!p) {
    const hay = peers
      .map((x) => corto(x.DNSName || x.HostName || ''))
      .filter(Boolean)
      .slice(0, 6);
    return {
      estado: 'off',
      detalle: `No encuentro «${o.maquina ?? o.ssh ?? o.host}» entre tus máquinas de Tailscale${
        hay.length ? ` (están: ${hay.join(', ')})` : ' (no hay otras)'
      }`,
      paso: 1,
      falla: 'otra',
      arreglo: [
        'Entra a Tailscale en la otra máquina con la misma cuenta.',
        ...(hay.length
          ? ['Si ya está con otro nombre, ponlo en mando.json → ajustes.otraOficina.maquina.']
          : []),
      ],
    };
  }
  const peer: PeerTailscale = {
    nombre: corto(p.DNSName || p.HostName || ''),
    ip: p.TailscaleIPs?.find((ip) => ip.includes('.')) ?? p.TailscaleIPs?.[0] ?? null,
  };
  if (p.Online === false) {
    const visto = hace(p.LastSeen, ahora);
    return {
      estado: 'off',
      detalle: `${peer.nombre} está fuera de línea en Tailscale${visto ? ` (la vio ${visto})` : ''}`,
      paso: 2,
      falla: 'otra',
      arreglo: [
        `Prende ${o.nombre} y revisa que no esté dormida.`,
        `En ${o.nombre}, abre Tailscale y elige «Connect».`,
      ],
      peer,
    };
  }
  return {
    estado: 'ok',
    detalle: `Las dos arriba: ${peer.nombre} en línea${peer.ip ? ` (${peer.ip})` : ''}`,
    peer,
  };
}

// ── SSH ────────────────────────────────────────────────────────────────────────────────────────────────────────

export const argsSsh = (destino: string, ...remoto: string[]): string[] => [
  '-o',
  'BatchMode=yes',
  '-o',
  `ConnectTimeout=${SSH_CONNECT_S}`,
  destino,
  ...remoto,
];

/** `ssh -o BatchMode=yes <destino> exit`: in without a password, in a few seconds. `exit` exists in every shell (Windows has no `true`). */
export function leerSsh(
  s: Salida,
  destino: string | null,
  o: ObjetivoOtra,
  ms: number,
): ResultadoEncendido {
  if (!destino)
    return {
      estado: 'off',
      detalle: 'Sin configurar: falta a dónde entrar',
      paso: 0,
      arreglo: [
        'En mando.json → ajustes.otraOficina pon "ssh" con el alias de tu ~/.ssh/config (o deja que use "host").',
      ],
    };
  if (s.noExiste)
    return {
      estado: 'off',
      detalle: 'No encuentro el programa ssh en esta máquina',
      paso: 0,
      arreglo: [
        'Instala el cliente de OpenSSH (en Windows: Configuración → Sistema → Características opcionales).',
      ],
    };
  if (s.ok) {
    const seg = (ms / 1000).toFixed(1);
    return ms > SSH_LENTO_MS
      ? {
          estado: 'warn',
          detalle: `Entra a ${destino} sin clave, pero tardó ${seg} s`,
          paso: 2,
          arreglo: [
            'Si va por la IP local, apunta el alias a la dirección de Tailscale de la otra máquina en ~/.ssh/config.',
          ],
        }
      : { estado: 'ok', detalle: `Entra a ${destino} sin clave en ${seg} s` };
  }
  const e = `${s.error}`.toLowerCase();
  const linea =
    s.error
      .split('\n')
      .find((l) => l.trim())
      ?.trim()
      .slice(0, 140) ?? '';
  if (s.tarde || /timed out|operation timed out/.test(e))
    return {
      estado: 'off',
      detalle: `${destino} no contestó por SSH en ${SSH_CONNECT_S} s`,
      paso: 1,
      falla: 'otra',
      arreglo: [
        'Primero Tailscale tiene que estar en verde.',
        `En ${o.nombre}, prende «Sesión remota» (Mac: Ajustes → General → Compartir) o el servicio OpenSSH (Windows).`,
      ],
    };
  if (/could not resolve|name or service not known|no such host/.test(e))
    return {
      estado: 'off',
      detalle: `No encuentro «${destino}» en la red`,
      paso: 0,
      arreglo: [
        `Revisa el alias «${destino}» en ~/.ssh/config (HostName = el nombre o la IP de Tailscale de ${o.nombre}).`,
      ],
    };
  if (/connection refused/.test(e))
    return {
      estado: 'off',
      detalle: `${destino} contesta, pero SSH no está prendido allá`,
      paso: 1,
      falla: 'otra',
      arreglo: [
        `En ${o.nombre}, prende «Sesión remota» (Mac: Ajustes → General → Compartir) o el servicio OpenSSH (Windows).`,
      ],
    };
  if (/host key verification failed|remote host identification has changed/.test(e))
    return {
      estado: 'off',
      detalle: `La huella de ${destino} no coincide con la guardada`,
      paso: 2,
      arreglo: [
        `Si reinstalaste ${o.nombre}, quita la huella vieja con \`ssh-keygen -R ${destino}\` y entra una vez a mano con \`ssh ${destino}\` para aceptar la nueva.`,
      ],
    };
  if (/permission denied|too many authentication failures/.test(e))
    return {
      estado: 'off',
      detalle: `${destino} pide clave: tu llave no está autorizada allá`,
      paso: 2,
      falla: 'otra',
      arreglo: [
        `Copia tu llave pública (~/.ssh/id_ed25519.pub) al final de ~/.ssh/authorized_keys en ${o.nombre}.`,
        `Prueba en una terminal: \`ssh -o BatchMode=yes ${destino} exit\` (no debe pedir nada).`,
      ],
    };
  return {
    estado: 'off',
    falla: 'otra',
    detalle: `No entra a ${destino}${linea ? `: ${linea}` : ''}`,
    paso: 1,
    arreglo: [`Prueba en una terminal: \`ssh ${destino}\` y mira qué dice.`],
  };
}

// ── herdr ──────────────────────────────────────────────────────────────────────────────────────────────────────

interface MaquinaHerdr {
  id?: string;
  label?: string;
  target?: string;
  enabled?: boolean;
}

/** `herdr 0.9.5` → `0.9.5` (the first version-looking word of an output). */
export const versionDe = (texto: string): string | null =>
  /\bherdr\s+v?(\d+\.\d+(?:\.\d+)?)/i.exec(texto)?.[1] ?? null;

function leerLista(s: Salida): MaquinaHerdr[] | null {
  if (!s.ok) return null;
  try {
    const i = s.salida.indexOf('[');
    const v = JSON.parse(i >= 0 ? s.salida.slice(i) : s.salida) as unknown;
    return Array.isArray(v) ? (v as MaquinaHerdr[]) : null;
  } catch {
    return null;
  }
}

const encontrar = (lista: MaquinaHerdr[], quiero: string[]): MaquinaHerdr | undefined =>
  lista.find((m) =>
    [m.label, m.target, m.id]
      .filter((v): v is string => !!v)
      .some((v) => quiero.includes(v.toLowerCase()) || quiero.includes(corto(v))),
  );

/** One herdr process: its id, its Windows session, whether it is the server. */
export interface ProcesoHerdr {
  pid: number;
  sesion: number;
  /** Its command line said `server`; null when Windows didn't let us read it. */
  servidor: boolean | null;
}

/** `pid|session|command line` lines of the PowerShell query below. */
export function leerProcesosHerdr(salida: string): ProcesoHerdr[] {
  const out: ProcesoHerdr[] = [];
  for (const l of salida.split(/\r?\n/)) {
    const m = /^(\d+)\|(\d+)\|(.*)$/.exec(l.trim());
    if (!m) continue;
    const cmd = (m[3] ?? '').trim();
    const args = cmd.replace(/^"[^"]*"|^\S+/, '');
    out.push({
      pid: Number(m[1]),
      sesion: Number(m[2]),
      servidor: cmd ? /(^|\s)server(\s|$)/i.test(args) : null,
    });
  }
  return out;
}

const PS_HERDR =
  'Get-CimInstance Win32_Process -Filter "Name=\'herdr.exe\'" | ForEach-Object { "$($_.ProcessId)|$($_.SessionId)|$($_.CommandLine)" }';

/** Who started this machine's herdr server: the desktop (fine) or an SSH session (session 0: no credentials). */
export function leerServidorHerdr(ps: ProcesoHerdr[] | null): ResultadoEncendido | null {
  if (!ps) return null;
  const escritorio = ps.find((p) => p.servidor === true && p.sesion !== 0);
  const cero = ps.filter((p) => p.sesion === 0);
  if (escritorio)
    return {
      estado: 'ok',
      detalle: `el servidor de herdr de aquí corre desde el escritorio (sesión ${escritorio.sesion})`,
    };
  if (cero.length)
    return {
      estado: 'off',
      detalle:
        'El servidor de herdr de esta máquina lo levantó una conexión SSH (sesión 0): ahí git y gh no tienen credenciales',
      paso: 3,
      arreglo: [
        'En la otra máquina, desactiva esta mientras tanto: `herdr machine disable <id>` (el id sale en `herdr machine list`).',
        'Aquí, en una terminal: `herdr server stop`.',
        'Abre herdr desde el escritorio (su acceso directo o perfil de terminal) y vuelve a revisar.',
        'Luego, en la otra máquina: `herdr machine enable <id>`.',
      ],
    };
  if (!ps.length)
    return {
      estado: 'off',
      detalle: 'herdr no está abierto en esta máquina',
      paso: 3,
      arreglo: ['Abre herdr desde el escritorio (su acceso directo o perfil de terminal).'],
    };
  return null;
}

interface EstadoHerdr {
  id?: string;
  label?: string;
  status?: string;
  error?: string | null;
}

/** The first JSON array of an output (a remote command may print it after other lines, or twice). */
function primeraLista<T>(texto: string): T[] | null {
  const a = texto.indexOf('[');
  if (a < 0) return null;
  const fin = /\n\]/.exec(texto.slice(a));
  for (const corte of [fin ? a + fin.index + 2 : -1, texto.lastIndexOf(']') + 1]) {
    if (corte <= a) continue;
    try {
      const v = JSON.parse(texto.slice(a, corte)) as unknown;
      if (Array.isArray(v)) return v as T[];
    } catch {
      continue;
    }
  }
  return null;
}

/** The machine's entry in `herdr machine status --json` (by id when the list has several). */
export function estadoDeMaquina(s: Salida | null, id: string | undefined): EstadoHerdr | undefined {
  const v = s ? primeraLista<EstadoHerdr>(s.salida) : null;
  return v?.find((x) => x.id === id) ?? (v?.length === 1 ? v[0] : undefined);
}

/** herdr says the link is fine (0.9.5 says «reachable»); without a status there is nothing against it. */
const estadoBueno = (st: EstadoHerdr | undefined): boolean =>
  !st?.status || ['ok', 'connected', 'reachable'].includes(st.status);

/**
 * `herdr --machine <id> status server` went all the way to the other server and back. `herdr machine status` can say
 * «stopped or incompatible» for a link that works (seen from Windows to macOS), so this is what decides then.
 */
export const sondaContesta = (s: Salida | null): boolean =>
  !!s?.ok && /status:\s*running/i.test(s.salida) && !/compatible:\s*no\b/i.test(s.salida);

const argsSonda = (id: string): string[] => ['--machine', id, 'status', 'server'];

const sinPuntoFinal = (error: string | null | undefined): string =>
  error ? ` («${error.split(';')[0]?.trim()}»)` : '';

/** From here to the other machine: saved and enabled here, and the link answering. */
export function leerHerdr(i: {
  o: ObjetivoOtra;
  lista: Salida;
  estado: Salida | null;
  /** `herdr --machine <id> status server`, asked only when `machine status` complains. */
  sonda?: Salida | null;
  ssh: string | null;
  /** `herdr --version` here, and the other one's output with its own. */
  version?: string | null;
  remota?: Salida | null;
}): ResultadoEncendido {
  const { o } = i;
  if (i.lista.noExiste)
    return {
      estado: 'off',
      detalle: 'No encuentro herdr en esta máquina',
      paso: 0,
      arreglo: ['Instala herdr (herdr.dev) y ábrelo desde el escritorio.'],
    };
  const lista = leerLista(i.lista);
  if (!lista)
    return {
      estado: 'warn',
      detalle: i.lista.tarde ? 'herdr no contestó a tiempo' : 'herdr no dio su lista de máquinas',
      paso: 0,
      arreglo: ['Abre herdr desde el escritorio y vuelve a revisar.'],
    };
  const m = encontrar(lista, candidatos(o));
  if (!m)
    return {
      estado: 'off',
      detalle: `${o.nombre} no está agregada aquí`,
      paso: 0,
      arreglo: [
        i.ssh
          ? `Aquí, en una terminal: \`herdr machine add ${i.ssh}\`.`
          : 'Aquí, en una terminal: `herdr machine add <alias ssh>`.',
      ],
    };
  if (m.enabled === false)
    return {
      estado: 'off',
      detalle: `${o.nombre} está agregada pero desactivada aquí`,
      paso: 1,
      arreglo: [`Aquí, en una terminal: \`herdr machine enable ${m.id ?? m.label ?? ''}\`.`],
    };
  const st = estadoDeMaquina(i.estado, m.id);
  if (estadoBueno(st)) return { estado: 'ok', detalle: `${o.nombre} activada aquí y contesta` };
  if (sondaContesta(i.sonda ?? null))
    return {
      estado: 'ok',
      detalle: `${o.nombre} activada aquí y contesta (herdr la marca con error, pero la prueba directa sí entra)`,
    };
  const partes = [
    `${o.nombre} activada aquí, pero herdr no logra hablar con el de allá${sinPuntoFinal(st?.error)}`,
  ];
  const sugiere = /`([^`]+)`/.exec(st?.error ?? '')?.[1];
  const allaV = i.remota ? versionDe(i.remota.salida) : null;
  const distintas = !!(allaV && i.version && allaV !== i.version);
  if (distintas) partes.push(`herdr ${i.version ?? '?'} aquí y ${allaV} en ${o.nombre}`);
  return {
    estado: 'warn',
    detalle: partes.join('; '),
    paso: 2,
    falla: 'otra',
    arreglo: [
      ...(distintas
        ? [`Pon la misma versión de herdr en las dos (\`herdr update\` en la que va atrás).`]
        : []),
      `En ${o.nombre}, abre herdr desde el escritorio (su servidor tiene que estar corriendo allá).`,
      ...(sugiere
        ? [
            `Aquí, en una terminal, prueba lo que sugiere herdr: \`${sugiere}\` (si entra, cierra esa ventana y vuelve a revisar).`,
          ]
        : []),
    ],
  };
}

/**
 * From the other machine back here: this one saved and enabled there and answering (read over SSH) and (Windows) this
 * machine's herdr server, the one the other connects to, started from the desktop.
 */
export function leerHerdrVuelta(i: {
  o: ObjetivoOtra;
  /** The other machine's own list, over SSH; null when SSH is down. */
  remota: Salida | null;
  /** Its `herdr machine status`, over SSH, and its direct probe when that one complains. */
  estadoAlla?: Salida | null;
  sondaAlla?: Salida | null;
  /** This machine's names, to find it in the other's list. */
  yo: string[];
  servidor: ResultadoEncendido | null;
}): ResultadoEncendido {
  const { o } = i;
  let r: ResultadoEncendido;
  const allá = i.remota ? leerLista(i.remota) : null;
  const yo = allá ? encontrar(allá, i.yo) : undefined;
  if (!i.remota)
    r = {
      estado: 'warn',
      detalle: `Sin SSH no puedo ver si ${o.nombre} llega a esta máquina`,
      paso: 1,
    };
  else if (!allá)
    r = {
      estado: 'warn',
      detalle: `No pude leer la lista de herdr de ${o.nombre} por SSH`,
      paso: 2,
    };
  else if (!yo)
    r = {
      estado: 'off',
      detalle: `En ${o.nombre} esta máquina no está agregada`,
      paso: 0,
      arreglo: [
        `En ${o.nombre}, en una terminal: \`herdr machine add <alias ssh de esta máquina>\`.`,
      ],
    };
  else if (yo.enabled === false)
    r = {
      estado: 'off',
      detalle: `En ${o.nombre} esta máquina está desactivada`,
      paso: 1,
      arreglo: [
        `En ${o.nombre}, en una terminal: \`herdr machine enable ${yo.id ?? yo.label ?? ''}\`.`,
      ],
    };
  else {
    const st = estadoDeMaquina(i.estadoAlla ?? null, yo.id);
    r =
      estadoBueno(st) || sondaContesta(i.sondaAlla ?? null)
        ? { estado: 'ok', detalle: `${o.nombre} tiene esta máquina activada y llega a ella` }
        : {
            estado: 'warn',
            detalle: `${o.nombre} tiene esta máquina activada, pero no logra hablar con ella${sinPuntoFinal(st?.error)}`,
            paso: 2,
            falla: 'esta',
            arreglo: ['Abre herdr aquí desde el escritorio y vuelve a revisar.'],
          };
  }
  // The session-0 trap is a Windows one: on macOS the server always runs in the user's session
  const s = i.servidor;
  if (!s) return r;
  if (s.estado === 'ok') return { ...r, detalle: `${r.detalle}; ${s.detalle}` };
  const manda = peor(r.estado, s.estado) !== r.estado;
  const arreglo = [...(r.arreglo ?? []), ...(s.arreglo ?? [])];
  return {
    estado: peor(r.estado, s.estado),
    detalle: `${r.detalle}; ${s.detalle}`,
    paso: manda ? (s.paso ?? 3) : (r.paso ?? s.paso ?? 3),
    // The server's problem is this machine's; otherwise the side is whatever the way back said
    ...(manda ? { falla: 'esta' as const } : r.falla ? { falla: r.falla } : {}),
    ...(arreglo.length ? { arreglo } : {}),
  };
}

// ── Deskflow ───────────────────────────────────────────────────────────────────────────────────────────────────

/** Where Deskflow keeps its settings on each system (the first that exists wins). */
export function rutasDeskflow(
  plataforma: NodeJS.Platform,
  home: string,
  env: NodeJS.ProcessEnv,
): string[] {
  if (plataforma === 'win32')
    return [
      path.join(
        env['APPDATA'] ?? path.join(home, 'AppData', 'Roaming'),
        'Deskflow',
        'Deskflow.conf',
      ),
    ];
  if (plataforma === 'darwin')
    return [
      path.join(home, 'Library', 'Preferences', 'Deskflow', 'Deskflow.conf'),
      path.join(home, 'Library', 'Deskflow', 'Deskflow.conf'),
      path.join(home, '.config', 'Deskflow', 'Deskflow.conf'),
    ];
  return [path.join(home, '.config', 'Deskflow', 'Deskflow.conf')];
}

/** Deskflow's INI as { section: { key: value } } (Qt style: `[client]` then `remoteHost=…`). */
export function leerIni(texto: string): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  let sec = '';
  for (const raw of texto.split(/\r?\n/)) {
    const l = raw.trim();
    if (!l || l.startsWith(';') || l.startsWith('#')) continue;
    const s = /^\[(.+)\]$/.exec(l);
    if (s) {
      sec = (s[1] ?? '').toLowerCase();
      continue;
    }
    const i = l.indexOf('=');
    if (i < 1) continue;
    (out[sec] ??= {})[l.slice(0, i).trim()] = l.slice(i + 1).trim();
  }
  return out;
}

/** What Deskflow's settings say: client or server, where the client goes, on which port. */
export interface ConfigDeskflow {
  modo: 'cliente' | 'servidor' | 'ninguno';
  remoto: string | null;
  puerto: number;
}

export function configDeskflow(texto: string): ConfigDeskflow {
  const ini = leerIni(texto);
  const core = ini['core'] ?? {};
  const modo =
    core['coreMode'] === '1' ? 'cliente' : core['coreMode'] === '2' ? 'servidor' : 'ninguno';
  const p = Number(core['port'] ?? ini['server']?.['port'] ?? DESKFLOW_PUERTO);
  return {
    modo,
    remoto: ini['client']?.['remoteHost']?.replace(/^"|"$/g, '') || null,
    puerto: Number.isInteger(p) && p > 0 && p < 65536 ? p : DESKFLOW_PUERTO,
  };
}

/** The keyboard shared with Deskflow: running, and (as a client) the address it looks for answering. */
export function leerTeclado(i: {
  o: ObjetivoOtra;
  config: ConfigDeskflow | null;
  ruta: string | null;
  corriendo: boolean | null;
  /** The TCP knock on the server Deskflow looks for: null = it answered. */
  toque: string | null | undefined;
  peer: PeerTailscale | undefined;
}): ResultadoEncendido {
  const { o } = i;
  const sugerido = i.peer ? `${i.peer.nombre}${i.peer.ip ? ` (o ${i.peer.ip})` : ''}` : null;
  if (!i.config)
    return {
      estado: 'off',
      detalle: 'No encuentro la configuración de Deskflow en esta máquina',
      paso: 0,
      arreglo: [
        'Instala Deskflow (deskflow.org), ábrelo y configúralo una vez: así deja su archivo de ajustes.',
      ],
    };
  if (i.corriendo === false)
    return {
      estado: 'off',
      detalle: 'Deskflow no está corriendo en esta máquina',
      paso: 1,
      arreglo: [
        'Abre Deskflow y da «Start». Para que no vuelva a pasar, activa que arranque con la computadora.',
      ],
    };
  if (i.config.modo === 'servidor')
    return {
      estado: 'ok',
      detalle: `Corre como servidor: ${o.nombre} se conecta a esta máquina (revisa su tablero para el otro lado)`,
    };
  if (i.config.modo === 'ninguno')
    return {
      estado: 'warn',
      detalle: 'Deskflow no está puesto ni como servidor ni como cliente',
      paso: 0,
      arreglo: [
        'Abre Deskflow y elige si esta máquina comparte su teclado (servidor) o usa el de la otra (cliente).',
      ],
    };
  if (!i.config.remoto)
    return {
      estado: 'off',
      detalle: 'Deskflow es cliente pero no dice a qué servidor conectarse',
      paso: 2,
      arreglo: [
        `En Deskflow, en «Dirección del servidor», escribe ${sugerido ?? `el nombre de Tailscale de ${o.nombre}`}.`,
      ],
    };
  const dir = `${i.config.remoto}:${i.config.puerto}`;
  const local = esIpLocal(i.config.remoto);
  if (i.toque) {
    return {
      estado: 'off',
      detalle: `Deskflow busca ${dir} y esa dirección ya no contesta (${i.toque})`,
      paso: 2,
      falla: 'otra',
      arreglo: [
        ...(local
          ? [
              `${i.config.remoto} es una IP de tu red de casa: el router la cambia. Usa la de Tailscale, que no cambia.`,
            ]
          : []),
        `En Deskflow, cambia «Dirección del servidor» a ${sugerido ?? `el nombre de Tailscale de ${o.nombre}`} y da «Apply».`,
        `Si ya es esa, revisa que Deskflow esté corriendo como servidor en ${o.nombre}.`,
      ],
    };
  }
  if (local)
    return {
      estado: 'warn',
      detalle: `Conecta con ${dir}, pero es una IP de tu red de casa: si el router la cambia, se pierde`,
      paso: 2,
      arreglo: [
        `En Deskflow, cambia «Dirección del servidor» a ${sugerido ?? `el nombre de Tailscale de ${o.nombre}`}: esa no cambia.`,
      ],
    };
  return { estado: 'ok', detalle: `Corre y su servidor contesta en ${dir}` };
}

// ── The real machine ───────────────────────────────────────────────────────────────────────────────────────────

function tocarReal(host: string, puerto: number, ms: number): Promise<string | null> {
  return new Promise((resolve) => {
    const s = net.connect({ host: host.replace(/^\[|\]$/g, ''), port: puerto });
    const fin = (err: string | null) => {
      s.removeAllListeners();
      s.destroy();
      resolve(err);
    };
    s.setTimeout(ms, () => fin('no contestó a tiempo'));
    s.once('connect', () => fin(null));
    s.once('error', (e: NodeJS.ErrnoException) =>
      fin(
        e.code === 'ECONNREFUSED'
          ? 'la máquina contesta, pero Deskflow no escucha ahí'
          : e.code === 'ENOTFOUND' || e.code === 'EAI_AGAIN'
            ? 'no encuentro ese nombre'
            : e.code === 'EHOSTUNREACH' || e.code === 'ENETUNREACH'
              ? 'no hay ruta hasta ella'
              : 'no se pudo llegar',
      ),
    );
  });
}

function ejecutarUno(bin: string, args: string[], ms: number): Promise<Salida> {
  return new Promise((resolve) => {
    execFile(
      bin,
      args,
      { timeout: ms, windowsHide: true, maxBuffer: 2 * 1024 * 1024, encoding: 'utf8' },
      (err, stdout, stderr) => {
        if (!err) return resolve({ ok: true, salida: `${stdout}`, error: `${stderr}` });
        const e = err as NodeJS.ErrnoException & { killed?: boolean; signal?: string };
        const codigo: unknown = err.code;
        resolve({
          ok: false,
          salida: `${stdout ?? ''}`,
          error: `${stderr || e.message || ''}`,
          ...(e.code === 'ENOENT' ? { noExiste: true } : {}),
          ...(typeof codigo === 'number' ? { codigo } : {}),
          ...(e.killed || e.signal === 'SIGTERM' ? { tarde: true } : {}),
        });
      },
    );
  });
}

export function sistemaReal(): Sistema {
  return {
    plataforma: process.platform,
    async ejecutar(bins, args, ms) {
      let ultimo: Salida = { ok: false, salida: '', error: '', noExiste: true };
      for (const b of bins) {
        if (path.isAbsolute(b) && !fs.existsSync(b)) continue;
        ultimo = await ejecutarUno(b, args, ms);
        if (!ultimo.noExiste) return ultimo;
      }
      return ultimo;
    },
    tocar: tocarReal,
    leer(file) {
      try {
        return fs.readFileSync(file, 'utf8');
      } catch {
        return null;
      }
    },
    home: os.homedir(),
    env: process.env,
    hostname: os.hostname(),
    ahora: Date.now,
  };
}

/** A herdr command on the other machine: plain first; the Homebrew paths for a Mac whose SSH shell has a short PATH. */
const enLaOtra = (...cmds: string[]): string =>
  `${cmds.map((c) => `herdr ${c}`).join(' && ')} || (PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin"; ${cmds.map((c) => `herdr ${c}`).join('; ')})`;
const HERDR_REMOTO = enLaOtra('--version', 'machine list --json');
const HERDR_REMOTO_ESTADO = enLaOtra('machine status --json');

/** Whether Deskflow runs: its processes on this system (null = couldn't tell). */
async function deskflowCorre(sis: Sistema): Promise<boolean | null> {
  if (sis.plataforma === 'win32') {
    const s = await sis.ejecutar(['tasklist'], ['/FO', 'CSV', '/NH'], CMD_MS);
    if (!s.ok) return null;
    return /"deskflow(-core|-server|-client)?\.exe"/i.test(s.salida);
  }
  const s = await sis.ejecutar(['pgrep', '/usr/bin/pgrep'], ['-il', 'deskflow'], CMD_MS);
  if (s.noExiste) return null;
  return s.ok && /deskflow/i.test(s.salida);
}

/** This machine's names, to find it in the other one's herdr list. */
function misNombres(sis: Sistema, o: ObjetivoOtra, yoTailscale: string | null): string[] {
  const out = new Set<string>();
  for (const v of [sis.hostname, yoTailscale, o.esta]) {
    if (!v) continue;
    out.add(v.toLowerCase());
    out.add(corto(v));
  }
  out.delete('');
  return [...out];
}

/** Every row of the walk, checked for real; commands in parallel where they don't depend on each other. */
export async function revisarEncendido(
  o: ObjetivoOtra,
  sis: Sistema = sistemaReal(),
): Promise<Encendido> {
  if (!o.ssh && !o.maquina && !o.host) {
    const sin = (p: number): ResultadoEncendido => ({
      estado: 'off',
      detalle: 'Sin configurar: falta decir cuál es la otra máquina',
      paso: p,
      falla: 'esta',
      arreglo: [
        'En los ajustes del HQ (mando.json → ajustes.otraOficina) pon "host" y, si hace falta, "ssh" y "maquina".',
      ],
    });
    return { tailscale: sin(1), ssh: sin(0), herdr: sin(0), herdrVuelta: sin(0), teclado: sin(2) };
  }
  const destino = nombreSeguro(o.ssh);
  const hb = herdrBins();
  const rutaDf =
    rutasDeskflow(sis.plataforma, sis.home, sis.env).find((r) => sis.leer(r) !== null) ?? null;
  const textoDf = rutaDf ? sis.leer(rutaDf) : null;
  const cfgDf = textoDf !== null ? configDeskflow(textoDf) : null;

  const t0 = sis.ahora();
  const [ts, ssh, lista, procs, corre, toque, ver] = await Promise.all([
    sis.ejecutar(tailscaleBins(sis.plataforma, sis.env), ['status', '--json'], CMD_MS),
    destino
      ? sis
          .ejecutar(['ssh'], argsSsh(destino, 'exit'), SSH_MS)
          .then((s) => ({ s, ms: sis.ahora() - t0 }))
      : Promise.resolve(null),
    sis.ejecutar(hb, ['machine', 'list', '--json'], CMD_MS),
    sis.plataforma === 'win32'
      ? sis.ejecutar(
          ['powershell.exe', 'powershell'],
          ['-NoProfile', '-NonInteractive', '-Command', PS_HERDR],
          CMD_MS + 2_000,
        )
      : Promise.resolve(null),
    cfgDf ? deskflowCorre(sis) : Promise.resolve(null),
    cfgDf?.modo === 'cliente' && cfgDf.remoto && nombreSeguro(cfgDf.remoto)
      ? sis.tocar(cfgDf.remoto, cfgDf.puerto, KNOCK_MS)
      : Promise.resolve(undefined),
    sis.ejecutar(hb, ['--version'], CMD_MS),
  ]);

  const tailscale = leerTailscale(ts, o, sis.plataforma, sis.ahora());
  const sshR = leerSsh(ssh?.s ?? { ok: false, salida: '', error: '' }, destino, o, ssh?.ms ?? 0);

  const maq = leerLista(lista);
  const m = maq ? encontrar(maq, candidatos(o)) : undefined;
  let yoTs: string | null = null;
  try {
    const d = JSON.parse(ts.salida) as { Self?: PeerJson };
    yoTs = d.Self?.DNSName || d.Self?.HostName || null;
  } catch {
    yoTs = null;
  }
  const porSsh = (comando: string): Promise<Salida | null> =>
    sshR.estado !== 'off' && destino
      ? sis.ejecutar(['ssh'], argsSsh(destino, comando), SSH_MS)
      : Promise.resolve(null);
  const [estado, remota, estadoAlla] = await Promise.all([
    m?.enabled && m.id && nombreSeguro(m.id)
      ? sis.ejecutar(hb, ['machine', 'status', m.id, '--json'], CMD_MS)
      : Promise.resolve(null),
    porSsh(HERDR_REMOTO),
    porSsh(HERDR_REMOTO_ESTADO),
  ]);
  const yo = misNombres(sis, o, yoTs);
  const alla = remota ? leerLista(remota) : null;
  const yoAlla = alla ? encontrar(alla, yo) : undefined;
  // The direct probe, only for a direction whose `machine status` complains
  const [sonda, sondaAlla] = await Promise.all([
    m?.id && nombreSeguro(m.id) && estado && !estadoBueno(estadoDeMaquina(estado, m.id))
      ? sis.ejecutar(hb, argsSonda(m.id), SSH_MS)
      : Promise.resolve(null),
    yoAlla?.id &&
    yoAlla.enabled !== false &&
    nombreSeguro(yoAlla.id) &&
    !estadoBueno(estadoDeMaquina(estadoAlla, yoAlla.id))
      ? porSsh(enLaOtra(argsSonda(yoAlla.id).join(' ')))
      : Promise.resolve(null),
  ]);
  const herdr = leerHerdr({
    o,
    lista,
    estado,
    sonda,
    remota,
    ssh: destino,
    version: versionDe(ver.salida),
  });
  const herdrVuelta = leerHerdrVuelta({
    o,
    remota,
    estadoAlla,
    sondaAlla,
    yo,
    servidor: procs && procs.ok ? leerServidorHerdr(leerProcesosHerdr(procs.salida)) : null,
  });
  const teclado = leerTeclado({
    o,
    config: cfgDf,
    ruta: rutaDf,
    corriendo: corre,
    toque,
    peer: tailscale.peer,
  });
  const ts2: ResultadoEncendido = { ...tailscale };
  delete (ts2 as { peer?: unknown }).peer;
  return { tailscale: ts2, ssh: sshR, herdr, herdrVuelta, teclado };
}
