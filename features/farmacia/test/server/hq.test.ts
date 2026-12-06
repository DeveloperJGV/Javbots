import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { esOrigen } from '../../../mando/core/marca.js';
import { createMandoFeature } from '../../../mando/server/mandoFeature.js';
import { ORIGEN_LISTA } from '../../server/constants.js';
import { createFarmaciaFeature } from '../../server/farmaciaFeature.js';
import { crearFuenteSembrada } from '../../server/fuentes.js';
import { DEMO } from './semilla.js';

const AHORA = new Date(2026, 11, 5, 15, 0).getTime();
const now = () => AHORA;
let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'farmacia-hq-'));
});
afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

function montar() {
  let mando: ReturnType<typeof createMandoFeature> | undefined;
  let refrescos = 0;
  const farmacia = createFarmaciaFeature({
    fuente: crearFuenteSembrada({ archivo: DEMO, now }),
    lista: () => mando?.lista,
    onAvisos: () => {
      refrescos++;
      mando?.refrescar();
    },
    timers: false,
    now,
  });
  mando = createMandoFeature({
    dataFile: path.join(dir, 'mando.json'),
    simulado: '1',
    timers: false,
    now,
    farmacia: () => farmacia.avisosHQ(),
  });
  return { farmacia, mando, refrescos: () => refrescos };
}

describe('la farmacia en el HQ', () => {
  it('su origen es válido para la Lista', () => {
    expect(esOrigen(ORIGEN_LISTA)).toBe(true);
  });

  it('«Qué viene» trae sus avisos, con el medicamento y el paciente, bajo su propio origen', async () => {
    const { farmacia, mando, refrescos } = montar();
    await mando.queViene.leer();
    const antes = mando.queViene.estado();
    expect(antes.origenes.some((o) => o.tipo === 'farmacia')).toBe(false);
    await farmacia.leer();
    expect(refrescos()).toBe(1);
    const qv = mando.queViene.estado();
    const i = qv.origenes.findIndex((o) => o.tipo === 'farmacia');
    expect(i).toBeGreaterThan(0);
    const suyos = qv.renglones.filter((r) => r.origen === i).map((r) => r.titulo);
    expect(suyos).toContain('Vitamina D3 1000 UI · Sofía');
    expect(suyos).toContain('Gotas para oídos 3 gotas · Tango');
    expect(suyos.some((t) => t === 'Se está acabando: Levotiroxina 100 mcg · Daniel')).toBe(true);
    expect(JSON.stringify(qv)).not.toMatch(/Cajita Secreta|Pastilla Oculta|uid-/);
  });

  it('el botón sube a la Lista (simulada) sin duplicar', async () => {
    const { farmacia, mando } = montar();
    await mando.lista.sincronizar();
    await farmacia.leer();
    await farmacia.subirCompras();
    const titulos = () =>
      mando.lista
        .tareas()
        .filter((t) => t.marca?.o === ORIGEN_LISTA)
        .map((t) => t.titulo);
    expect(titulos()).toHaveLength(7);
    expect(titulos()).toContain('Comprar Omeprazol 20 mg');
    expect(titulos()).not.toContain('Comprar Termómetro');
    await farmacia.subirCompras();
    expect(titulos()).toHaveLength(7);
    expect(farmacia.status().compras.find((c) => c.nombre === 'Curitas')?.enLista).toBe(true);
  });
});
