import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';

import { createAgendaGoogle } from '../../../agenda/server/agendaGoogle.js';
import type { GoogleApi } from '../../../google/server/googleAccount.js';
import { lecturaCompartida } from '../../../google/server/lecturaCompartida.js';
import { createMandoLecturaGoogle } from '../../server/lecturaGoogle.js';

// The agenda moves to the HQ (fase 5): both floors' plans, the migration of saved plans, and the shared Google read.

const REPO = path.resolve(__dirname, '..', '..', '..', '..');
const WALL = 0;
const VOID = 255;

interface Pieza {
  uid: string;
  type: string;
  col: number;
  row: number;
}
interface Plano {
  cols: number;
  rows: number;
  tiles: number[];
  tileColors: unknown[];
  areaTiles: Array<string | null>;
  carpetTiles: unknown[];
  furniture: Pieza[];
  areas: Array<{ label: string }>;
}
interface Manifest {
  footprintW: number;
  footprintH: number;
  backgroundTiles?: number;
  canPlaceOnWalls?: boolean;
  canPlaceOnSurfaces?: boolean;
}

const leer = (rel: string): Plano =>
  JSON.parse(fs.readFileSync(path.join(REPO, rel), 'utf8')) as Plano;
const PERSONAL_REL = 'features/agenda/planos/piso.json';
const HQ_REL = 'features/mando/planos/piso.json';
const PERSONAL = leer(PERSONAL_REL);
const HQ = leer(HQ_REL);
/** The HQ plan of the octagon bridge (25x21), frozen for the migrations that lead to it. */
const OCT = leer('features/mando/arte/antes/piso-octagono-25x21.json');

/** Every piece's manifest by id, from the shared furniture and every feature's; a group's members (rotations,
 * states) inherit what the group says and they don't. */
const MANIFESTS = (() => {
  const out = new Map<string, Manifest>();
  const dirs = [path.join(REPO, 'webview-ui', 'public', 'assets', 'furniture')];
  for (const f of fs.readdirSync(path.join(REPO, 'features')))
    dirs.push(path.join(REPO, 'features', f, 'assets', 'furniture'));
  type Nodo = Partial<Manifest> & { id?: string; members?: Nodo[] };
  const recorrer = (n: Nodo, padre: Partial<Manifest>) => {
    const m = { ...padre, ...n } as Manifest & Nodo;
    if (n.id && n.footprintW && n.footprintH) out.set(n.id, m);
    for (const h of n.members ?? []) recorrer(h, { ...m, members: undefined } as Partial<Manifest>);
  };
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const d of fs.readdirSync(dir)) {
      const file = path.join(dir, d, 'manifest.json');
      if (fs.existsSync(file)) recorrer(JSON.parse(fs.readFileSync(file, 'utf8')) as Nodo, {});
    }
  }
  return out;
})();

/** Pieces whose art is private (arte/privado, not in the repo): the plan still places them, so their footprint is
 * here. They must match the manifests the private art brings; without that art they aren't drawn nor block. */
const SIN_ARTE_PUBLICO: Record<string, Manifest> = {
  FARMACIA_BOTARGA: { footprintW: 3, footprintH: 3, backgroundTiles: 2 },
  FARMACIA_PELUCHE_BOTARGA: { footprintW: 1, footprintH: 2, canPlaceOnSurfaces: true },
  FARMACIA_PELUCHE_DUENO: { footprintW: 1, footprintH: 2, canPlaceOnSurfaces: true },
};

function manifestOf(type: string): Manifest {
  const m = MANIFESTS.get(type) ?? MANIFESTS.get(type.split(':')[0]) ?? SIN_ARTE_PUBLICO[type];
  if (!m) throw new Error(`sin manifest: ${type}`);
  return m;
}

const isFloor = (t: number | undefined) => t !== undefined && t !== WALL && t !== VOID;

/** Checks a floor plan: pieces inside the map and on a place that takes them, none on top of another, all walkable. */
function revisar(
  p: Plano,
  encerradaDeAntes: (c: number, r: number) => boolean = () => false,
): { alcanzables: Set<number> } {
  const at = (c: number, r: number) => r * p.cols + c;
  const pisadas = new Map<number, string>();
  const muro = new Map<number, string>();
  for (const f of p.furniture) {
    const m = manifestOf(f.type);
    expect(f.col, f.uid).toBeGreaterThanOrEqual(0);
    // A wall piece may stick out above the map (the elevator: only its bottom row is on the wall)
    expect(m.canPlaceOnWalls ? f.row + m.footprintH - 1 : f.row, f.uid).toBeGreaterThanOrEqual(0);
    expect(f.col + m.footprintW, f.uid).toBeLessThanOrEqual(p.cols);
    expect(f.row + m.footprintH, f.uid).toBeLessThanOrEqual(p.rows);
    if (m.canPlaceOnSurfaces) continue;
    const bottom = f.row + m.footprintH - 1;
    for (let c = f.col; c < f.col + m.footprintW; c++) {
      if (m.canPlaceOnWalls) {
        expect(p.tiles[at(c, bottom)], `${f.uid} en el muro`).toBe(WALL);
        const otro = muro.get(at(c, bottom));
        expect(otro, `${f.uid} encima de ${otro}`).toBeUndefined();
        muro.set(at(c, bottom), f.uid);
        continue;
      }
      for (let r = f.row + (m.backgroundTiles ?? 0); r <= bottom; r++) {
        expect(isFloor(p.tiles[at(c, r)]), `${f.uid} ${c},${r} en el piso`).toBe(true);
        const otro = pisadas.get(at(c, r));
        expect(otro, `${f.uid} encima de ${otro}`).toBeUndefined();
        pisadas.set(at(c, r), f.uid);
      }
    }
  }
  expect(new Set(p.furniture.map((f) => f.uid)).size).toBe(p.furniture.length);
  // Every free floor tile, reachable on foot from the first one
  const libre = (i: number) => isFloor(p.tiles[i]) && !pisadas.has(i);
  const libres = p.tiles.map((_, i) => i).filter(libre);
  const vistos = new Set([libres[0]]);
  const cola = [libres[0]];
  while (cola.length) {
    const i = cola.shift()!;
    const c = i % p.cols;
    for (const n of [i - p.cols, i + p.cols, c > 0 ? i - 1 : -1, c < p.cols - 1 ? i + 1 : -1])
      if (n >= 0 && n < p.tiles.length && !vistos.has(n) && libre(n)) {
        vistos.add(n);
        cola.push(n);
      }
  }
  const sueltas = libres.filter(
    (i) => !vistos.has(i) && !encerradaDeAntes(i % p.cols, Math.floor(i / p.cols)),
  );
  expect(sueltas.map((i) => [i % p.cols, Math.floor(i / p.cols)])).toEqual([]);
  // Every area has floor someone can stand on
  for (const a of p.areas)
    expect(
      libres.some((i) => p.areaTiles[i] === a.label),
      a.label,
    ).toBe(true);
  return { alcanzables: vistos };
}

/** A floor piece has a reachable tile next to it to stand on. */
function sePuedeLlegar(p: Plano, f: Pieza, alcanzables: Set<number>): boolean {
  const m = manifestOf(f.type);
  for (let r = f.row - 1; r <= f.row + m.footprintH; r++)
    for (let c = f.col - 1; c <= f.col + m.footprintW; c++)
      if (alcanzables.has(r * p.cols + c)) return true;
  return false;
}

describe('el piso Personal sin la Agenda', () => {
  it('es un plano válido: todo dentro, nada encimado y todo alcanzable a pie', () => {
    // Behind the Directorio's sofa and palm there is a pocket of 5 tiles nobody reaches; it was already there (rows
    // 18-19, far from the agenda's corner) and that room isn't this phase's to rearrange
    revisar(PERSONAL, (c, r) => c <= 4 && r >= 18);
  });

  it('ya no tiene nada de la Agenda y conserva sus cinco cuartos y el quiosco de Ofertas', () => {
    expect(PERSONAL.furniture.filter((f) => f.uid.startsWith('agenda-'))).toEqual([]);
    expect(PERSONAL.furniture.filter((f) => f.type.startsWith('AGENDA_'))).toEqual([]);
    expect(PERSONAL.areas.map((a) => a.label).sort()).toEqual(
      ['Cerebro', 'Directorio', 'Farmacia', 'Frasco', 'Freelance', 'Sala Xbox'].sort(),
    );
    expect(PERSONAL.areaTiles.includes('Agenda')).toBe(false);
    expect(PERSONAL.furniture.filter((f) => f.type === 'OFERTAS_KIOSK')).toHaveLength(1);
    // The agenda's corner is the pharmacy now (features/farmacia): its floor is the Farmacia area (cols 1-17, rows 2-9)
    for (let r = 2; r <= 9; r++)
      for (let c = 1; c <= 17; c++)
        expect(PERSONAL.areaTiles[r * PERSONAL.cols + c], `${c},${r}`).toBe('Farmacia');
  });
});

describe('el cuarto de la Agenda en el HQ', () => {
  it('es un plano válido y la consola se alcanza a pie', () => {
    const { alcanzables } = revisar(HQ);
    const consola = HQ.furniture.find((f) => f.type === 'AGENDA_CONSOLE');
    expect(consola).toBeDefined();
    expect(sePuedeLlegar(HQ, consola!, alcanzables)).toBe(true);
    // In the Agenda area of the HQ
    expect(HQ.areaTiles[(consola!.row + 1) * HQ.cols + consola!.col]).toBe('Agenda');
  });
});

describe('migración de planos guardados (agenda-migrar.cjs)', () => {
  const SCRIPT = path.join(REPO, 'features', 'mando', 'arte', 'agenda-migrar.cjs');
  let dir: string | undefined;
  afterEach(() => {
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  /** The Personal floor as it was: the agenda room (features/agenda/planos/agenda.json) in its corner, with doors. */
  function personalViejo(): Plano {
    const cuarto = leer('features/agenda/planos/agenda.json');
    const p = structuredClone(PERSONAL);
    // Before the pharmacy took the corner (features/farmacia)
    p.furniture = p.furniture.filter((f) => !f.uid.startsWith('farmacia-'));
    p.areas = p.areas.filter((a) => a.label !== 'Farmacia');
    for (let r = 0; r <= 10; r++)
      for (let c = 0; c <= 17; c++) {
        const i = r * p.cols + c;
        const j = r * cuarto.cols + c;
        p.tiles[i] = cuarto.tiles[j];
        p.tileColors[i] = cuarto.tileColors[j];
        p.areaTiles[i] = cuarto.areaTiles[j];
        p.carpetTiles[i] = cuarto.carpetTiles[j];
      }
    for (const [c, r] of [
      [18, 6],
      [18, 7],
      [10, 10],
      [10, 11],
    ])
      p.tiles[r * p.cols + c] = 4;
    p.furniture = [...cuarto.furniture, ...p.furniture];
    p.areas = [{ label: 'Agenda' }, ...p.areas];
    return p;
  }

  function hqViejo(): Plano {
    const p = structuredClone(OCT);
    p.furniture = p.furniture.filter((f) => f.row < 10);
    p.carpetTiles = p.carpetTiles.map((t, i) => (Math.floor(i / p.cols) >= 12 ? null : t));
    return p;
  }

  it('saca la Agenda del piso Personal, la pone en el HQ, deja respaldo y lo ajeno no cambia', () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hq-agenda-migrar-'));
    const personal = path.join(dir, 'layout~agenda.json');
    const hq = path.join(dir, 'layout~mando.json');
    const otro = path.join(dir, 'layout~otro.json');
    const viejoP = personalViejo();
    // Something of the owner's elsewhere on each floor, and a tile changed outside the agenda's corner
    viejoP.furniture.push({ uid: 'mio-1', type: 'PLANT', col: 30, row: 4 });
    viejoP.tileColors[5 * viejoP.cols + 30] = { h: 1, s: 2, b: 3, c: 4 };
    const viejoH = hqViejo();
    viejoH.furniture.push({ uid: 'mio-2', type: 'PLANT', col: 2, row: 8 });
    fs.writeFileSync(personal, JSON.stringify(viejoP));
    fs.writeFileSync(hq, JSON.stringify(viejoH));
    fs.writeFileSync(otro, JSON.stringify({ cols: 3, rows: 3, furniture: [] }));
    const correr = () =>
      execFileSync(process.execPath, [SCRIPT, personal, hq, otro], { encoding: 'utf8' });
    correr();
    // Then the pharmacy's own migration (features/farmacia/arte/migrar.cjs) puts its room in the corner
    execFileSync(process.execPath, [
      path.join(REPO, 'features', 'farmacia', 'arte', 'migrar.cjs'),
      personal,
    ]);
    const p1 = JSON.parse(fs.readFileSync(personal, 'utf8')) as Plano;
    const h1 = JSON.parse(fs.readFileSync(hq, 'utf8')) as Plano;
    // Personal: the same as the new plan, plus the owner's piece and tile
    const esperadoP = structuredClone(PERSONAL);
    esperadoP.furniture = [
      ...esperadoP.furniture,
      { uid: 'mio-1', type: 'PLANT', col: 30, row: 4 },
    ];
    esperadoP.tileColors[5 * esperadoP.cols + 30] = { h: 1, s: 2, b: 3, c: 4 };
    expect(p1.tiles).toEqual(esperadoP.tiles);
    expect(p1.tileColors).toEqual(esperadoP.tileColors);
    expect(p1.areaTiles).toEqual(esperadoP.areaTiles);
    expect(p1.carpetTiles).toEqual(esperadoP.carpetTiles);
    expect(p1.furniture.map((f) => f.uid).sort()).toEqual(
      esperadoP.furniture.map((f) => f.uid).sort(),
    );
    expect(p1.areas.map((a) => a.label)).not.toContain('Agenda');
    // HQ: the agenda's pieces and rug arrived; the owner's piece stays
    expect(h1.furniture.map((f) => f.uid).sort()).toEqual(
      [...OCT.furniture.map((f) => f.uid), 'mio-2'].sort(),
    );
    expect(h1.carpetTiles).toEqual(OCT.carpetTiles);
    expect(h1.tiles).toEqual(OCT.tiles);
    // Backups of the originals; another size untouched and without backup
    expect(JSON.parse(fs.readFileSync(personal + '.antes-agenda', 'utf8'))).toEqual(viejoP);
    expect(JSON.parse(fs.readFileSync(hq + '.antes-agenda', 'utf8'))).toEqual(viejoH);
    expect(fs.existsSync(otro + '.antes-agenda')).toBe(false);
    // Twice gives the same, and the backup is still the original
    const antes = [fs.readFileSync(personal, 'utf8'), fs.readFileSync(hq, 'utf8')];
    const salida = correr();
    expect(salida).toContain('ya estaba');
    expect([fs.readFileSync(personal, 'utf8'), fs.readFileSync(hq, 'utf8')]).toEqual(antes);
    expect(JSON.parse(fs.readFileSync(personal + '.antes-agenda', 'utf8'))).toEqual(viejoP);
  });
});

describe('migración del HQ al Puente de la maqueta (puente-migrar.cjs)', () => {
  const SCRIPT = path.join(REPO, 'features', 'mando', 'arte', 'puente-migrar.cjs');
  /** The HQ plan as it was before the mock-up's bridge (37x21: Proyectos | Puente | Taller, Agenda below). */
  const ANTES = leer('features/mando/test/server/fixtures/piso-antes-maqueta.json');
  let dir: string | undefined;
  afterEach(() => {
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  it('el plano de antes queda igual al nuevo, lo del dueño se queda o se recorre, con respaldo, y dos veces no cambia', () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hq-puente-migrar-'));
    const hq = path.join(dir, 'layout~mando.json');
    const otro = path.join(dir, 'layout~otro.json');
    const viejo = structuredClone(ANTES);
    // Something of the owner's in Proyectos and in the Agenda, a tile of theirs, and a piece in the old workshop
    viejo.furniture.push({ uid: 'mio-p', type: 'PLANT', col: 6, row: 8 });
    viejo.furniture.push({ uid: 'mio-a', type: 'PLANT', col: 24, row: 18 });
    viejo.furniture.push({ uid: 'mio-t', type: 'PLANT', col: 30, row: 8 });
    viejo.tileColors[8 * viejo.cols + 2] = { h: 1, s: 2, b: 3, c: 4 };
    fs.writeFileSync(hq, JSON.stringify(viejo));
    fs.writeFileSync(otro, JSON.stringify({ cols: 3, rows: 3, furniture: [] }));
    const correr = () => execFileSync(process.execPath, [SCRIPT, hq, otro], { encoding: 'utf8' });
    const salida = correr();
    const nuevo = JSON.parse(fs.readFileSync(hq, 'utf8')) as Plano;
    const esperado = structuredClone(OCT);
    esperado.tileColors[8 * esperado.cols + 2] = { h: 1, s: 2, b: 3, c: 4 };
    expect([nuevo.cols, nuevo.rows]).toEqual([OCT.cols, OCT.rows]);
    expect(nuevo.tiles).toEqual(esperado.tiles);
    expect(nuevo.tileColors).toEqual(esperado.tileColors);
    expect(nuevo.areaTiles).toEqual(esperado.areaTiles);
    expect(nuevo.carpetTiles).toEqual(esperado.carpetTiles);
    expect(nuevo.furniture.map((f) => f.uid).sort()).toEqual(
      [...OCT.furniture.map((f) => f.uid), 'mio-p', 'mio-a'].sort(),
    );
    // Proyectos stays, the Agenda moves three columns left; the old bridge and workshop pieces are named
    expect(nuevo.furniture.find((f) => f.uid === 'mio-p')).toMatchObject({ col: 6, row: 8 });
    expect(nuevo.furniture.find((f) => f.uid === 'mio-a')).toMatchObject({ col: 21, row: 18 });
    expect(salida).toContain('mio-t');
    expect(salida).toContain('mando-consola');
    revisar(nuevo);
    // Backup of the original; another size untouched
    expect(JSON.parse(fs.readFileSync(hq + '.antes-maqueta', 'utf8'))).toEqual(viejo);
    expect(fs.existsSync(otro + '.antes-maqueta')).toBe(false);
    // Twice: nothing changes and the backup is still the original
    const antes = fs.readFileSync(hq, 'utf8');
    expect(correr()).toContain('ya estaba');
    expect(fs.readFileSync(hq, 'utf8')).toBe(antes);
    expect(JSON.parse(fs.readFileSync(hq + '.antes-maqueta', 'utf8'))).toEqual(viejo);
  });
});

describe('migración al Puente cuadrado (hq-a-migrar.cjs)', () => {
  const SCRIPT = path.join(REPO, 'features', 'mando', 'arte', 'hq-a-migrar.cjs');
  const ANTES = leer('features/mando/test/server/fixtures/piso-antes-maqueta.json');
  let dir: string | undefined;
  afterEach(() => {
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });
  const correr = (...args: string[]) =>
    execFileSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

  it('el plano del octágono queda igual al nuevo, dice lo que no pasa, deja respaldo y dos veces no cambia', () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hq-a-migrar-'));
    const hq = path.join(dir, 'layout~mando.json');
    const otro = path.join(dir, 'layout~otro.json');
    const viejo = structuredClone(OCT);
    viejo.furniture.push({ uid: 'mio-1', type: 'PLANT', col: 2, row: 3 });
    fs.writeFileSync(hq, JSON.stringify(viejo));
    fs.writeFileSync(otro, JSON.stringify({ cols: 3, rows: 3, furniture: [] }));
    // A dry run only says what it would do
    expect(correr('--ver', hq)).toContain('mio-1');
    expect(JSON.parse(fs.readFileSync(hq, 'utf8'))).toEqual(viejo);
    expect(fs.existsSync(hq + '.antes-hq-a')).toBe(false);
    const salida = correr(hq, otro);
    expect(salida).toContain('mio-1');
    expect(JSON.parse(fs.readFileSync(hq, 'utf8'))).toEqual(HQ);
    expect(JSON.parse(fs.readFileSync(hq + '.antes-hq-a', 'utf8'))).toEqual(viejo);
    expect(fs.existsSync(otro + '.antes-hq-a')).toBe(false);
    expect(JSON.parse(fs.readFileSync(otro, 'utf8'))).toEqual({ cols: 3, rows: 3, furniture: [] });
    const antes = fs.readFileSync(hq, 'utf8');
    correr(hq);
    expect(fs.readFileSync(hq, 'utf8')).toBe(antes);
    expect(JSON.parse(fs.readFileSync(hq + '.antes-hq-a', 'utf8'))).toEqual(viejo);
  });

  it('uno de antes del octágono (37x21) pasa por las dos migraciones y queda igual al nuevo', () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hq-a-migrar-37-'));
    const hq = path.join(dir, 'layout~mando.json');
    fs.writeFileSync(hq, JSON.stringify(ANTES));
    correr(hq);
    const nuevo = JSON.parse(fs.readFileSync(hq, 'utf8')) as Plano;
    expect([nuevo.cols, nuevo.rows]).toEqual([HQ.cols, HQ.rows]);
    expect(nuevo).toEqual(HQ);
    revisar(nuevo);
  });
});

describe('Qué viene y la Agenda comparten la lectura de Google', () => {
  /** A fake Google: answers every GET with the URL's events, counting calls per URL. */
  function falso() {
    const llamadas: string[] = [];
    const api: GoogleApi = async (url, init) => {
      llamadas.push(`${init?.method ?? 'GET'} ${url}`);
      await Promise.resolve();
      return {
        items: [{ id: 'e1', status: 'confirmed', summary: 'X', start: { date: '2026-12-02' } }],
      };
    };
    return { api, llamadas };
  }

  it('la misma lectura sale una vez, se reusa un rato, y una escritura la olvida', async () => {
    const { api, llamadas } = falso();
    let t = 0;
    const c = lecturaCompartida(api, { ttlMs: 1000, now: () => t });
    const [a, b] = await Promise.all([c('u1'), c('u1')]);
    expect(llamadas).toEqual(['GET u1']);
    // Each one gets its own copy
    (a.items as unknown[]).push('cambio');
    expect((b.items as unknown[]).length).toBe(1);
    t = 500;
    await c('u1');
    expect(llamadas).toHaveLength(1);
    await c('u1', { method: 'POST', body: {} });
    await c('u1');
    expect(llamadas).toEqual(['GET u1', 'POST u1', 'GET u1']);
    t = 2000;
    await c('u1');
    expect(llamadas).toHaveLength(4);
  });

  it('una lectura que falla no se guarda', async () => {
    let n = 0;
    const c = lecturaCompartida(async () => {
      n++;
      if (n === 1) throw new Error('falló');
      return { ok: true };
    });
    await expect(c('u')).rejects.toThrow('falló');
    expect(await c('u')).toEqual({ ok: true });
    expect(n).toBe(2);
  });

  it('el primer tramo de eventos y la primera página de tareas son la misma llamada que hace la Agenda', async () => {
    const { api, llamadas } = falso();
    const c = lecturaCompartida(api);
    const desde = new Date(2026, 11, 2);
    const hasta = new Date(2026, 11, 16);
    // The agenda reads today and the next 6 days (AGENDA_DAYS = 7)
    await createAgendaGoogle(c).listEvents('cal@x', desde, new Date(2026, 11, 9));
    const mando = createMandoLecturaGoogle(c);
    const eventos = await mando.eventos('cal@x', desde, hasta);
    // Two stretches of 7 days: the first one shared, the event that comes in both only once
    expect(llamadas.filter((l) => l.includes('/events'))).toHaveLength(2);
    expect(eventos).toHaveLength(1);
    // Tasks: the agenda reads every list's first page (the fake has one list, «e1»); the HQ's read of that list is
    // the same call, so it doesn't go out again
    await createAgendaGoogle(c).listTasks('2026-12-09');
    expect(llamadas.filter((l) => l.includes('/lists/e1/tasks?'))).toHaveLength(1);
    await mando.pendientes('e1');
    expect(llamadas.filter((l) => l.includes('/lists/e1/tasks?'))).toHaveLength(1);
  });
});
