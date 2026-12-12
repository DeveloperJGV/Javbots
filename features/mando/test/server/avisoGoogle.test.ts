import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { diasEntre } from '../../core/avisoGoogle.js';
import { createAvisoGoogle } from '../../server/avisoGoogle.js';
import { createMandoFeature } from '../../server/mandoFeature.js';
import type { EstadoFuente, MandoFuente } from '../../server/tasksCliente.js';
import { createMandoTasksSimulado } from '../../server/tasksSimulado.js';

/** Hora local, para que las cuentas no dependan de la zona de quien corre la prueba. */
const dia = (mes: number, d: number, h = 12) => new Date(2026, mes - 1, d, h).getTime();

describe('el recordatorio de Google', () => {
  let home: string;
  let archivo: string;
  let ahora: number;
  let estado: EstadoFuente;
  let sesion: string | undefined;
  let fuente: MandoFuente;

  beforeEach(() => {
    home = fs.mkdtempSync(path.join(os.tmpdir(), 'mando-aviso-'));
    archivo = path.join(home, 'mando-aviso-google.json');
    ahora = dia(10, 1, 23);
    estado = 'ok';
    sesion = new Date(ahora).toISOString();
    const cliente = createMandoTasksSimulado({});
    fuente = {
      cliente,
      lectura: cliente.lectura,
      simulado: true,
      estado: () => estado,
      conectadoDesde: () => (estado === 'ok' ? sesion : undefined),
    };
  });
  afterEach(() => fs.rmSync(home, { recursive: true, force: true }));

  const aviso = () => createAvisoGoogle({ archivo, fuente, now: () => ahora });

  it('cuenta días de calendario, no bloques de 24 horas', () => {
    expect(diasEntre(dia(10, 1, 23), dia(10, 2, 0))).toBe(1);
    expect(diasEntre(dia(10, 1, 0), dia(10, 1, 23))).toBe(0);
  });

  it('sale a los 30 días, no antes', () => {
    expect(aviso().pendiente()).toBeUndefined();
    ahora = dia(10, 30, 23);
    expect(aviso().pendiente()).toBeUndefined();
    ahora = dia(10, 31, 0);
    expect(aviso().pendiente()).toEqual({ desde: '2026-10-01' });
  });

  it('sigue pendiente si la oficina estuvo cerrada, hasta atenderlo', () => {
    aviso().pendiente();
    ahora = dia(12, 20);
    expect(aviso().pendiente()).toEqual({ desde: '2026-10-01' });
    expect(aviso().pendiente()).toEqual({ desde: '2026-10-01' });
  });

  it('«Sigue así» no se repite y cuenta otros 30 días', () => {
    aviso().pendiente();
    ahora = dia(11, 5);
    aviso().seguir();
    expect(aviso().pendiente()).toBeUndefined();
    ahora = dia(12, 4);
    expect(aviso().pendiente()).toBeUndefined();
    ahora = dia(12, 5);
    expect(aviso().pendiente()).toEqual({ desde: '2026-10-01' });
  });

  it('sin Google no sale, y volver a entrar empieza la cuenta', () => {
    aviso().pendiente();
    ahora = dia(11, 15);
    estado = 'sinSesion';
    expect(aviso().pendiente()).toBeUndefined();
    estado = 'ok';
    sesion = new Date(ahora).toISOString();
    expect(aviso().pendiente()).toBeUndefined();
    expect(createAvisoGoogle({ archivo, fuente: null }).pendiente()).toBeUndefined();
  });

  it('sin fecha de sesión cuenta desde la primera vez que lo vio, y desconectar la borra', () => {
    sesion = undefined;
    aviso().pendiente();
    ahora = dia(10, 31);
    expect(aviso().pendiente()).toEqual({ desde: '2026-10-01' });
    estado = 'sinSesion';
    aviso().pendiente();
    expect(fs.existsSync(archivo)).toBe(false);
  });

  it('guarda solo fechas', () => {
    aviso().pendiente();
    expect(Object.keys(JSON.parse(fs.readFileSync(archivo, 'utf8'))).sort()).toEqual([
      'cuentaDesde',
      'desde',
      'sesion',
      'version',
    ]);
  });

  it('viaja en mandoStatus a las páginas con token y «Sigue así» lo quita', () => {
    aviso().pendiente();
    ahora = dia(11, 2);
    const feature = createMandoFeature({
      dataFile: path.join(home, 'mando.json'),
      fuente,
      now: () => ahora,
      timers: false,
    });
    const recibidos: Array<Record<string, unknown>> = [];
    const client = {
      privileged: true,
      send: (m: Record<string, unknown>) => void recibidos.push(m),
    };
    feature.connect!(client as never);
    feature.handleClientMessage!({ type: 'webviewReady' } as never, client as never);
    expect(recibidos.at(-1)!.avisoGoogle).toEqual({ desde: '2026-10-01' });
    // Sin token no se puede atender
    feature.handleClientMessage!(
      { type: 'seguirMandoAvisoGoogle' } as never,
      { ...client, privileged: false } as never,
    );
    expect(aviso().pendiente()).toBeDefined();
    feature.handleClientMessage!({ type: 'seguirMandoAvisoGoogle' } as never, client as never);
    expect(recibidos.at(-1)!.avisoGoogle).toBeUndefined();
    feature.dispose!();
  });
});
