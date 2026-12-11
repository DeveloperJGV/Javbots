import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { ConnectionsStatus } from '../../../../core/src/messages.js';
import type { Comprobador } from '../../server/comprobaciones.js';
import { createConnectionsFeature, leerAjustesTablero } from '../../server/connectionsFeature.js';
import { ENCENDIDO_FILAS } from '../../server/constants.js';
import {
  configDeskflow,
  type Encendido,
  esIpLocal,
  leerHerdr,
  leerHerdrVuelta,
  leerProcesosHerdr,
  leerServidorHerdr,
  leerSsh,
  leerTailscale,
  leerTeclado,
  nombreSeguro,
  type ObjetivoOtra,
  revisarEncendido,
  type Salida,
  type Sistema,
} from '../../server/encendido.js';

// Everything here is made up: machine names, addresses and ids.
const O: ObjetivoOtra = {
  nombre: 'Mac',
  host: 'mac-prueba',
  ssh: 'mac-prueba',
  maquina: 'mac-prueba',
  esta: 'PC',
};
const AHORA = Date.parse('2026-12-04T18:00:00.000Z');
const ok = (salida: string): Salida => ({ ok: true, salida, error: '' });
const falla = (error: string, extra: Partial<Salida> = {}): Salida => ({
  ok: false,
  salida: '',
  error,
  ...extra,
});
const ts = (over: Record<string, unknown> = {}, peer: Record<string, unknown> = {}) =>
  ok(
    JSON.stringify({
      BackendState: 'Running',
      Self: { HostName: 'pc-prueba', DNSName: 'pc-prueba.red-inventada.ts.net.' },
      Peer: {
        a: {
          HostName: 'mac-prueba',
          DNSName: 'mac-prueba.red-inventada.ts.net.',
          TailscaleIPs: ['100.64.0.2', 'fd7a::2'],
          Online: true,
          ...peer,
        },
        b: { HostName: 'tele', DNSName: 'tele.red-inventada.ts.net.', Online: false },
      },
      ...over,
    }),
  );

describe('Tailscale en las dos', () => {
  it('verde: esta con sesión y la otra en línea, con su dirección de Tailscale', () => {
    const r = leerTailscale(ts(), O, 'win32', AHORA);
    expect(r).toMatchObject({ estado: 'ok', peer: { nombre: 'mac-prueba', ip: '100.64.0.2' } });
    expect(r.detalle).toContain('mac-prueba en línea');
  });
  it('rojo: no instalado, sin sesión o apagado aquí (paso 1, con cómo prenderlo)', () => {
    expect(leerTailscale(falla('', { noExiste: true }), O, 'win32', AHORA)).toMatchObject({
      estado: 'off',
      paso: 0,
    });
    const sin = leerTailscale(ts({ BackendState: 'NeedsLogin' }), O, 'darwin', AHORA);
    expect(sin).toMatchObject({ estado: 'off', paso: 0 });
    expect(sin.detalle).toContain('no tiene sesión');
    expect(sin.arreglo?.[0]).toContain('barra de menú');
    expect(leerTailscale(ts({ BackendState: 'Stopped' }), O, 'win32', AHORA).detalle).toContain(
      'apagado',
    );
  });
  it('rojo: la otra no está entre tus máquinas, y dice cuáles sí', () => {
    const r = leerTailscale(
      ts(),
      { ...O, maquina: 'otra-cosa', ssh: 'otra-cosa', host: null },
      'win32',
      AHORA,
    );
    expect(r).toMatchObject({ estado: 'off', paso: 1 });
    expect(r.detalle).toContain('«otra-cosa»');
    expect(r.detalle).toContain('mac-prueba, tele');
  });
  it('rojo: la otra fuera de línea, con cuándo se vio', () => {
    const r = leerTailscale(
      ts({}, { Online: false, LastSeen: '2026-12-04T16:00:00Z' }),
      O,
      'win32',
      AHORA,
    );
    expect(r).toMatchObject({ estado: 'off', paso: 2 });
    expect(r.detalle).toBe('mac-prueba está fuera de línea en Tailscale (la vio hace 2 h)');
  });
  it('la encuentra por su IP de Tailscale o por su nombre completo', () => {
    expect(leerTailscale(ts(), { ...O, maquina: '100.64.0.2' }, 'win32', AHORA).estado).toBe('ok');
    expect(
      leerTailscale(ts(), { ...O, maquina: 'mac-prueba.red-inventada.ts.net' }, 'win32', AHORA)
        .estado,
    ).toBe('ok');
  });
});

describe('SSH hacia la otra', () => {
  it('dice en cuál máquina está la falla', () => {
    const lado = (err: string) => leerSsh(falla(err), 'mac-prueba', O, 0).falla ?? 'esta';
    expect(lado('ssh: connect to host mac-prueba port 22: Connection timed out')).toBe('otra');
    expect(lado('ssh: connect to host mac-prueba port 22: Connection refused')).toBe('otra');
    expect(lado('usuario@mac-prueba: Permission denied (publickey,password).')).toBe('otra');
    expect(lado('ssh: Could not resolve hostname mac-prueba: No such host is known.')).toBe('esta');
    expect(lado('Host key verification failed.')).toBe('esta');
  });
  it('verde rápido, amarillo lento', () => {
    expect(leerSsh(ok(''), 'mac-prueba', O, 700)).toMatchObject({ estado: 'ok' });
    expect(leerSsh(ok(''), 'mac-prueba', O, 700).detalle).toContain('0.7 s');
    expect(leerSsh(ok(''), 'mac-prueba', O, 4_200)).toMatchObject({ estado: 'warn', paso: 2 });
  });
  it('rojo con el porqué y el arreglo de cada caso', () => {
    const casos: Array<[string, RegExp, number]> = [
      ['ssh: connect to host mac-prueba port 22: Connection timed out', /no contestó/, 1],
      ['ssh: Could not resolve hostname mac-prueba: No such host is known.', /No encuentro/, 0],
      ['ssh: connect to host mac-prueba port 22: Connection refused', /SSH no está prendido/, 1],
      ['Host key verification failed.', /huella/, 2],
      ['usuario@mac-prueba: Permission denied (publickey,password).', /pide clave/, 2],
    ];
    for (const [err, re, paso] of casos) {
      const r = leerSsh(falla(err), 'mac-prueba', O, 0);
      expect(r.estado).toBe('off');
      expect(r.detalle).toMatch(re);
      expect(r.paso).toBe(paso);
      expect(r.arreglo?.length).toBeGreaterThan(0);
    }
    expect(
      leerSsh(falla('Host key verification failed.'), 'mac-prueba', O, 0).arreglo?.[0],
    ).toContain('`ssh-keygen -R mac-prueba`');
  });
  it('sin a dónde entrar: sin configurar', () => {
    expect(leerSsh(ok(''), null, O, 0)).toMatchObject({ estado: 'off', paso: 0 });
  });
  it('solo pasa a ssh nombres sin espacios ni guion al inicio', () => {
    expect(nombreSeguro('mac-prueba')).toBe('mac-prueba');
    expect(nombreSeguro('usuario@100.64.0.2')).toBe('usuario@100.64.0.2');
    expect(nombreSeguro('-oProxyCommand=x')).toBeNull();
    expect(nombreSeguro('a b')).toBeNull();
    expect(nombreSeguro('a;rm')).toBeNull();
  });
});

const lista = (...m: Array<Record<string, unknown>>) => ok(JSON.stringify(m));
const ENTRADA_ALLA = { id: 'id-pc', label: 'PC', target: 'pc-prueba', enabled: true };
const herdr = (over: Partial<Parameters<typeof leerHerdr>[0]> = {}) =>
  leerHerdr({
    o: O,
    lista: lista({ id: 'id-mac', label: 'MAC', target: 'mac-prueba', enabled: true }),
    estado: lista({ id: 'id-mac', label: 'MAC', status: 'reachable' }),
    ssh: 'mac-prueba',
    version: '1.0.0',
    remota: ok(`herdr 1.0.0\n${JSON.stringify([ENTRADA_ALLA])}`),
    ...over,
  });
const vuelta = (over: Partial<Parameters<typeof leerHerdrVuelta>[0]> = {}) =>
  leerHerdrVuelta({
    o: O,
    remota: ok(`herdr 1.0.0\n${JSON.stringify([ENTRADA_ALLA])}`),
    estadoAlla: lista({ id: 'id-pc', status: 'reachable' }),
    yo: ['pc-prueba'],
    servidor: {
      estado: 'ok',
      detalle: 'el servidor de herdr de aquí corre desde el escritorio (sesión 1)',
    },
    ...over,
  });
const INCOMPATIBLE =
  'remote Herdr server is stopped or incompatible; run `herdr --remote mac-prueba`';
const SONDA_BUENA = ok('status: running\nversion: 1.0.0\ncompatible: yes\n');

describe('herdr, cada sentido por separado', () => {
  it('verde: agregada, activada y contestando en los dos sentidos', () => {
    expect(herdr()).toEqual({ estado: 'ok', detalle: 'Mac activada aquí y contesta' });
    const v = vuelta();
    expect(v.estado).toBe('ok');
    expect(v.detalle).toContain('Mac tiene esta máquina activada');
    expect(v.arreglo).toBeUndefined();
  });
  it('distingue «no agregada», «agregada pero desactivada» y «activada», con su comando', () => {
    const no = herdr({ lista: lista() });
    expect(no).toMatchObject({ estado: 'off', paso: 0 });
    expect(no.detalle).toContain('no está agregada aquí');
    expect(no.arreglo).toContain('Aquí, en una terminal: `herdr machine add mac-prueba`.');
    const des = herdr({
      lista: lista({ id: 'id-mac', label: 'MAC', target: 'mac-prueba', enabled: false }),
    });
    expect(des).toMatchObject({ estado: 'off', paso: 1 });
    expect(des.detalle).toContain('agregada pero desactivada aquí');
    expect(des.arreglo).toContain('Aquí, en una terminal: `herdr machine enable id-mac`.');
  });
  it('esta máquina desactivada en el herdr de la otra (visto por SSH)', () => {
    const r = vuelta({
      remota: ok(JSON.stringify([{ ...ENTRADA_ALLA, enabled: false }])),
    });
    expect(r).toMatchObject({ estado: 'off', paso: 1 });
    expect(r.detalle).toContain('En Mac esta máquina está desactivada');
    expect(r.arreglo).toContain('En Mac, en una terminal: `herdr machine enable id-pc`.');
  });
  it('`machine status` marca error pero la prueba directa entra: verde, y lo dice', () => {
    const r = herdr({
      estado: lista({ id: 'id-mac', status: 'error', error: INCOMPATIBLE }),
      sonda: SONDA_BUENA,
    });
    expect(r.estado).toBe('ok');
    expect(r.detalle).toContain('la prueba directa sí entra');
    expect(r.arreglo).toBeUndefined();
  });
  it('ni la prueba directa entra: amarillo, con lo que herdr sugiere y las versiones', () => {
    const r = herdr({
      estado: lista({ id: 'id-mac', status: 'error', error: INCOMPATIBLE }),
      sonda: falla('no server'),
      remota: ok(`herdr 0.9.0\n${JSON.stringify([ENTRADA_ALLA])}`),
    });
    expect(r).toMatchObject({ estado: 'warn', paso: 2 });
    expect(r.detalle).toContain('«remote Herdr server is stopped or incompatible»');
    expect(r.detalle).toContain('herdr 1.0.0 aquí y 0.9.0 en Mac');
    expect(r.arreglo?.join(' ')).toContain('`herdr --remote mac-prueba`');
    expect(r.arreglo?.join(' ')).toContain('`herdr update`');
    expect(
      herdr({
        estado: lista({ id: 'id-mac', status: 'error' }),
        sonda: ok('status: running\ncompatible: no\n'),
      }).estado,
    ).toBe('warn');
  });
  it('la vuelta: el error de allá se desmiente con su prueba directa, o queda en amarillo', () => {
    const estadoAlla = lista({ id: 'id-pc', status: 'error', error: 'timed out' });
    expect(vuelta({ estadoAlla, sondaAlla: SONDA_BUENA }).estado).toBe('ok');
    const r = vuelta({ estadoAlla });
    expect(r).toMatchObject({ estado: 'warn', paso: 2 });
    expect(r.detalle).toContain('«timed out»');
  });
  it('sin SSH no se ve el otro lado: amarillo', () => {
    const r = vuelta({ remota: null });
    expect(r.estado).toBe('warn');
    expect(r.detalle).toContain('Sin SSH no puedo ver');
  });
  it('el servidor de aquí levantado por SSH (sesión 0): rojo con la receta', () => {
    const s = leerServidorHerdr(leerProcesosHerdr('500|0|\r\n'));
    const r = vuelta({ servidor: s });
    expect(r).toMatchObject({ estado: 'off', paso: 3 });
    expect(r.detalle).toContain('sesión 0');
    expect(r.arreglo?.join(' ')).toContain('`herdr server stop`');
  });
  it('lee los procesos: el servidor es el que dice «server», sin importar la ruta', () => {
    const procs = leerProcesosHerdr(
      ['10|1|"C:\\Programas\\server tools\\herdr.exe" server', '11|1|herdr.exe', '12|0|'].join(
        '\r\n',
      ),
    );
    expect(procs).toEqual([
      { pid: 10, sesion: 1, servidor: true },
      { pid: 11, sesion: 1, servidor: false },
      { pid: 12, sesion: 0, servidor: null },
    ]);
    expect(leerServidorHerdr(procs)?.estado).toBe('ok');
    expect(leerServidorHerdr([])?.detalle).toContain('no está abierto');
    expect(leerServidorHerdr(null)).toBeNull();
  });
  it('sin herdr instalado: rojo', () => {
    expect(herdr({ lista: falla('', { noExiste: true }) })).toMatchObject({
      estado: 'off',
      paso: 0,
    });
  });
});

const CONF_CLIENTE = (host: string) =>
  `[core]\r\ncomputerName=PC\r\ncoreMode=1\r\n\r\n[client]\r\nremoteHost=${host}\r\n`;

describe('Teclado compartido (Deskflow)', () => {
  const peer = { nombre: 'mac-prueba', ip: '100.64.0.2' };
  const tec = (over: Partial<Parameters<typeof leerTeclado>[0]> = {}) =>
    leerTeclado({
      o: O,
      config: configDeskflow(CONF_CLIENTE('100.64.0.2')),
      ruta: 'Deskflow.conf',
      corriendo: true,
      toque: null,
      peer,
      ...over,
    });
  it('lee su ajuste: cliente, a dónde va y el puerto de siempre', () => {
    expect(configDeskflow(CONF_CLIENTE('mac-prueba'))).toEqual({
      modo: 'cliente',
      remoto: 'mac-prueba',
      puerto: 24800,
    });
    expect(configDeskflow('[core]\ncoreMode=2\nport=24801\n')).toMatchObject({
      modo: 'servidor',
      puerto: 24801,
    });
  });
  it('verde: corre y su servidor contesta por Tailscale', () => {
    expect(tec()).toMatchObject({
      estado: 'ok',
      detalle: 'Corre y su servidor contesta en 100.64.0.2:24800',
    });
  });
  it('caso de hoy: busca una IP de casa que ya no contesta → recomienda la de Tailscale', () => {
    const r = tec({
      config: configDeskflow(CONF_CLIENTE('192.168.1.50')),
      toque: 'no contestó a tiempo',
    });
    expect(r).toMatchObject({ estado: 'off', paso: 2 });
    expect(r.detalle).toBe(
      'Deskflow busca 192.168.1.50:24800 y esa dirección ya no contesta (no contestó a tiempo)',
    );
    expect(r.arreglo?.join(' ')).toContain('mac-prueba (o 100.64.0.2)');
    expect(r.arreglo?.[0]).toContain('IP de tu red de casa');
  });
  it('amarillo: contesta, pero por una IP de casa que puede cambiar', () => {
    const r = tec({ config: configDeskflow(CONF_CLIENTE('192.168.1.50')) });
    expect(r).toMatchObject({ estado: 'warn', paso: 2 });
  });
  it('rojo: sin instalar, sin correr o sin dirección; servidor: verde', () => {
    expect(tec({ config: null })).toMatchObject({ estado: 'off', paso: 0 });
    expect(tec({ corriendo: false })).toMatchObject({ estado: 'off', paso: 1 });
    expect(tec({ config: configDeskflow('[core]\ncoreMode=1\n') })).toMatchObject({
      estado: 'off',
      paso: 2,
    });
    expect(tec({ config: configDeskflow('[core]\ncoreMode=2\n') }).estado).toBe('ok');
  });
  it('IPs de casa', () => {
    expect(['192.168.0.9', '10.1.2.3', '172.20.0.1', '169.254.1.1'].every(esIpLocal)).toBe(true);
    expect(['100.64.0.2', '172.32.0.1', 'mac-prueba', '8.8.8.8'].some(esIpLocal)).toBe(false);
  });
});

/** A fake machine: each command answers what the test says; records what ran. */
function sistema(
  over: Partial<
    Record<
      | 'tailscale'
      | 'ssh'
      | 'sshRemoto'
      | 'estadoAlla'
      | 'sonda'
      | 'lista'
      | 'estado'
      | 'ps'
      | 'tasklist'
      | 'version',
      Salida
    >
  > = {},
  plataforma: NodeJS.Platform = 'win32',
  conf: string | null = CONF_CLIENTE('100.64.0.2'),
): { sis: Sistema; corridos: string[][]; tocados: string[] } {
  const corridos: string[][] = [];
  const tocados: string[] = [];
  const sis: Sistema = {
    plataforma,
    async ejecutar(bins, args) {
      corridos.push([bins[0] ?? '', ...args]);
      const b = bins[0] ?? '';
      if (b === 'tailscale') return over.tailscale ?? ts();
      if (b === 'ssh') {
        const remoto = args.at(-1) ?? '';
        if (remoto === 'exit') return over.ssh ?? ok('');
        if (remoto.includes('machine status'))
          return over.estadoAlla ?? lista({ id: 'id-pc', status: 'reachable' });
        return (
          over.sshRemoto ??
          ok(
            `herdr 1.0.0\n${JSON.stringify([{ id: 'id-pc', target: 'pc-prueba', enabled: true }])}`,
          )
        );
      }
      if (b === 'herdr' && args[0] === '--machine') return over.sonda ?? falla('no server');
      if (b === 'herdr' && args[0] === '--version') return over.version ?? ok('herdr 1.0.0');
      if (b === 'herdr' && args[1] === 'list')
        return over.lista ?? lista({ id: 'id-mac', target: 'mac-prueba', enabled: true });
      if (b === 'herdr' && args[1] === 'status')
        return over.estado ?? lista({ id: 'id-mac', status: 'ok' });
      if (b.startsWith('powershell')) return over.ps ?? ok('7|1|herdr.exe server\r\n');
      if (b === 'tasklist')
        return over.tasklist ?? ok('"deskflow-core.exe","9","Console","1","10 K"\r\n');
      if (b === 'pgrep') return ok('9 deskflow-core\n');
      return falla('', { noExiste: true });
    },
    async tocar(host, puerto) {
      tocados.push(`${host}:${puerto}`);
      return host.startsWith('192.168.') ? 'no contestó a tiempo' : null;
    },
    leer: (f) => (f.endsWith('Deskflow.conf') ? conf : null),
    home: '/home/prueba',
    env: { APPDATA: '/home/prueba/AppData/Roaming' },
    hostname: 'PC-PRUEBA',
    ahora: () => AHORA,
  };
  return { sis, corridos, tocados };
}

describe('revisarEncendido: todas las piezas en una vuelta', () => {
  it('el falso error de `machine status` se desmiente con la prueba de solo lectura', async () => {
    const { sis, corridos } = sistema({
      estado: lista({ id: 'id-mac', status: 'error', error: 'stopped or incompatible' }),
      sonda: ok('status: running\ncompatible: yes\n'),
    });
    expect((await revisarEncendido(O, sis)).herdr.estado).toBe('ok');
    expect(corridos.map((c) => c.join(' '))).toContain('herdr --machine id-mac status server');
  });
  it('todo prendido: cinco verdes, solo lectura y con tiempo límite', async () => {
    const { sis, corridos, tocados } = sistema();
    const e = await revisarEncendido(O, sis);
    expect(Object.values(e).map((r) => r.estado)).toEqual(['ok', 'ok', 'ok', 'ok', 'ok']);
    // With nothing wrong there is no direct probe
    expect(corridos.some((c) => c[1] === '--machine')).toBe(false);
    expect(tocados).toEqual(['100.64.0.2:24800']);
    const planos = corridos.map((c) => c.join(' '));
    expect(planos).toContain('tailscale status --json');
    expect(
      planos.some((c) => c.startsWith('ssh -o BatchMode=yes -o ConnectTimeout=5 mac-prueba exit')),
    ).toBe(true);
    // Only reading commands: nothing that adds, enables, stops or changes anything
    expect(planos.join('\n')).not.toMatch(/\b(enable|disable|add|stop|up|down|set)\b(?!.*--json)/);
  });
  it('cada pieza caída sale con su porqué', async () => {
    const e = await revisarEncendido(
      O,
      sistema(
        {
          tailscale: ts({ BackendState: 'NeedsLogin' }),
          ssh: falla('Permission denied (publickey).'),
          lista: lista({ id: 'id-mac', target: 'mac-prueba', enabled: false }),
          tasklist: ok('"otro.exe","1","Console","1","1 K"'),
        },
        'win32',
        CONF_CLIENTE('192.168.1.50'),
      ).sis,
    );
    expect(e.tailscale.detalle).toContain('no tiene sesión');
    expect(e.ssh.detalle).toContain('pide clave');
    expect(e.herdr.detalle).toContain('desactivada aquí');
    expect(e.teclado.detalle).toContain('no está corriendo');
  });
  it('con SSH caído no pregunta al otro lado por SSH', async () => {
    const { sis, corridos } = sistema({ ssh: falla('Connection timed out', { tarde: true }) });
    const e = await revisarEncendido(O, sis);
    expect(e.ssh.estado).toBe('off');
    expect(corridos.filter((c) => c[0] === 'ssh')).toHaveLength(1);
    expect(e.herdrVuelta.detalle).toContain('Sin SSH');
  });
  it('en macOS no busca la sesión del servidor (es cosa de Windows) y busca Deskflow con pgrep', async () => {
    const { sis, corridos } = sistema({}, 'darwin');
    const e = await revisarEncendido(O, sis);
    expect(corridos.some((c) => c[0].startsWith('powershell'))).toBe(false);
    expect(corridos.some((c) => c[0] === 'pgrep')).toBe(true);
    expect(e.herdr.estado).toBe('ok');
    expect(e.teclado.estado).toBe('ok');
  });
  it('sin la otra máquina en los ajustes: todo «sin configurar», sin correr nada', async () => {
    const { sis, corridos } = sistema();
    const e = await revisarEncendido(
      { nombre: 'La otra', host: null, ssh: null, maquina: null, esta: 'PC' },
      sis,
    );
    expect(
      Object.values(e).every((r) => r.estado === 'off' && r.detalle.startsWith('Sin configurar')),
    ).toBe(true);
    expect(corridos).toEqual([]);
  });
});

describe('el tablero con el encendido', () => {
  let dir: string;
  beforeEach(() => (dir = fs.mkdtempSync(path.join(os.tmpdir(), 'encendido-'))));
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('los ajustes dicen a qué máquina: ssh y maquina, o el host', () => {
    const f = path.join(dir, 'mando.json');
    fs.writeFileSync(
      f,
      JSON.stringify({
        ajustes: {
          estaOficina: 'PC',
          otraOficina: { nombre: 'Mac', host: '100.64.0.2', puerto: 3100 },
        },
      }),
    );
    expect(leerAjustesTablero(f).objetivo).toEqual({
      nombre: 'Mac',
      host: '100.64.0.2',
      ssh: '100.64.0.2',
      maquina: '100.64.0.2',
      esta: 'PC',
    });
    fs.writeFileSync(
      f,
      JSON.stringify({
        ajustes: { otraOficina: { host: 'x', puerto: 1, ssh: 'mac-prueba', maquina: '-mal' } },
      }),
    );
    expect(leerAjustesTablero(f).objetivo).toMatchObject({
      ssh: 'mac-prueba',
      maquina: 'mac-prueba',
    });
  });

  it('cinco renglones en el grupo de la otra máquina, en orden de encendido, con su arreglo; el reloj no repite comandos', async () => {
    let llamadas = 0;
    let reloj = AHORA;
    const rojo: Encendido = {
      tailscale: { estado: 'ok', detalle: 'Las dos arriba' },
      ssh: { estado: 'ok', detalle: 'Entra' },
      herdr: {
        estado: 'off',
        detalle: 'desactivada',
        paso: 1,
        arreglo: ['`herdr machine enable id-mac`'],
      },
      herdrVuelta: { estado: 'ok', detalle: 'llega' },
      teclado: { estado: 'warn', detalle: 'IP de casa', paso: 2, arreglo: ['usa Tailscale'] },
    };
    const c: Comprobador = {
      arranque: () => ({ estado: 'ok', detalle: '' }),
      hooks: () => ({ estado: 'ok', detalle: '' }),
      otra: async () => {
        const v = { estado: 'ok' as const, detalle: '' };
        return { red: v, oficina: v, herdr: v };
      },
      encendido: async () => (llamadas++, rojo),
    };
    const feature = createConnectionsFeature({
      features: () => [],
      comprobador: c,
      settingsFile: path.join(dir, 'mando.json'),
      now: () => reloj,
      pollMs: 3_600_000,
    });
    await feature.poll(); // the read at start (nobody listening)
    expect(llamadas).toBe(0);
    const sent: ConnectionsStatus[] = [];
    feature.connect!({ privileged: true, send: (m) => sent.push(m as never) });
    await feature.poll();
    expect(llamadas).toBe(1);
    reloj += 30_000;
    await feature.poll(); // the timer, too soon: no commands again
    expect(llamadas).toBe(1);
    await feature.revisar(ENCENDIDO_FILAS.herdr); // asked by hand: always
    expect(llamadas).toBe(2);
    reloj += 200_000;
    await feature.poll();
    expect(llamadas).toBe(3);
    const piezas = sent.at(-1)!.tablero!.piezas;
    const otra = piezas.filter((p) => p.grupo === 'otra').sort((a, b) => a.orden - b.orden);
    expect(otra.map((p) => p.id)).toEqual([
      'otra-tailscale',
      'otra-ssh',
      'otra-enlace',
      'otra-enlace-vuelta',
      'otra-teclado',
      'otra-red',
      'otra-oficina',
      'otra-herdr',
    ]);
    const enlace = otra.find((p) => p.id === 'otra-enlace')!;
    expect(enlace).toMatchObject({
      estado: 'off',
      paso: 1,
      arreglo: ['`herdr machine enable id-mac`'],
    });
    expect(enlace.necesita).toEqual(['otra-ssh']);
    expect(otra.find((p) => p.id === 'otra-tailscale')!.arreglo).toBeUndefined();
    feature.dispose?.();
  });
});
