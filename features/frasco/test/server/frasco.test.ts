import Fastify from 'fastify';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  FrascoAjustes,
  FrascoCita,
  FrascoFecha,
  FrascoIdea,
  FrascoStatus,
} from '../../../../core/src/messages.js';
import type { FeatureClient } from '../../../../server/src/serverFeature.js';
import { GOOGLE_CALENDAR_SCOPE } from '../../../google/server/constants.js';
import type { GoogleSession } from '../../../google/server/googleFeature.js';
import { OWNER_MARK_KEY } from '../../server/constants.js';
import {
  calcularAvisos,
  diaDetallito,
  nivelFrasco,
  proximaOcurrencia,
  sacarPapelito,
} from '../../server/frascoAvisos.js';
import { defaultAjustes, readFrascoData } from '../../server/frascoData.js';
import { createFrascoFeature } from '../../server/frascoFeature.js';

type Raw = Record<string, unknown>;
const CAL = 'https://www.googleapis.com/calendar/v3';

/** A Calendar double: calendars, events (with the office's private mark), no network. */
function fakeGoogle(opts: { connected?: boolean; scopes?: string[] } = {}) {
  const calendars = [
    { id: 'cal-nos', summary: 'Nosotros', accessRole: 'writer' },
    { id: 'cal-otro', summary: 'Otro', accessRole: 'reader' },
  ];
  const events = new Map<string, Raw & { calendarId: string }>();
  const calls: Array<{ method: string; url: string; body?: unknown }> = [];
  let n = 0;
  const startOf = (e: Raw) => {
    const s = (e.start ?? {}) as Raw;
    return String(s.dateTime ?? s.date ?? '');
  };

  async function api(url: string, init: { method?: string; body?: unknown } = {}): Promise<Raw> {
    const method = init.method ?? 'GET';
    calls.push({ method, url, body: init.body });
    const u = new URL(url);
    if (url.startsWith(`${CAL}/users/me/calendarList`)) return { items: calendars };
    const m = /^\/calendar\/v3\/calendars\/([^/]+)\/events$/.exec(u.pathname);
    if (m) {
      const calendarId = decodeURIComponent(m[1]);
      if (method === 'POST') {
        const e = { ...(init.body as Raw), id: `ev${++n}`, calendarId };
        events.set(e.id, e);
        return e;
      }
      const from = (u.searchParams.get('timeMin') ?? '').slice(0, 10);
      const to = (u.searchParams.get('timeMax') ?? '9999').slice(0, 10);
      const want = u.searchParams.get('privateExtendedProperty')?.split('=');
      return {
        items: [...events.values()].filter(
          (e) =>
            e.calendarId === calendarId &&
            startOf(e).slice(0, 10) >= from &&
            startOf(e).slice(0, 10) <= to &&
            (!want ||
              ((e.extendedProperties as Raw)?.private as Raw)?.[want[0]] === want.slice(1).join('=')),
        ),
      };
    }
    throw new Error(`fake google: no route for ${method} ${url}`);
  }

  const session = {
    configured: true,
    connected: opts.connected ?? true,
    hasScope: (s: string) => (opts.scopes ?? [GOOGLE_CALENDAR_SCOPE]).includes(s),
    api,
    download: async () => Buffer.alloc(0),
    reconnectInDays: () => undefined,
    forget: () => {},
    onChange: () => () => {},
  } satisfies GoogleSession;

  return {
    session,
    calls,
    events,
    addEvent(calendarId: string, summary: string, date: string, serie?: string) {
      const id = `pre${++n}`;
      events.set(id, {
        id,
        calendarId,
        summary,
        start: { date },
        ...(serie ? { recurringEventId: serie } : {}),
      });
    },
    writes: () => calls.filter((c) => c.method !== 'GET'),
  };
}

// Mexico City is UTC-6 all year: 19:30Z is 13:30 there.
const at = (day: string, hhmm: string) => Date.parse(`${day}T${hhmm}:00-06:00`);
let clock = at('2026-12-02', '10:00'); // Wednesday

let dirs: string[] = [];
function setup(g = fakeGoogle(), seed?: unknown, random = () => 0) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'frasco-'));
  dirs.push(dir);
  const dataFile = path.join(dir, 'frasco.json');
  if (seed !== undefined)
    fs.writeFileSync(dataFile, typeof seed === 'string' ? seed : JSON.stringify(seed));
  const feature = createFrascoFeature({
    google: g.session,
    officeToken: () => 'tok',
    now: () => clock,
    random,
    dataFile,
    dir: path.join(dir, 'frasco'),
    timers: false,
  });
  const sent: FrascoStatus[] = [];
  const client: FeatureClient = {
    privileged: true,
    send: (m) => sent.push(m as unknown as FrascoStatus),
  };
  feature.connect?.(client);
  const send = async (msg: Raw, who = client) => {
    feature.handleClientMessage?.(msg, who);
    await feature.idle();
  };
  const file = () => JSON.parse(fs.readFileSync(dataFile, 'utf8')) as Raw;
  return { g, dir, dataFile, feature, sent, last: () => sent[sent.length - 1], send, client, file };
}

const idea = (id: string, over: Partial<FrascoIdea> = {}): FrascoIdea => ({
  id,
  link: `https://ejemplo.test/video/${id}`,
  titulo: `Idea ${id}`,
  autor: '@ejemplo',
  origen: 'manual',
  llego: '2026-11-28',
  esCita: 'si',
  lugar: null,
  tipo: null,
  precio: '$',
  porQue: null,
  estado: 'vigente',
  nota: null,
  ...over,
});
const cita = (id: string, over: Partial<FrascoCita> = {}): FrascoCita => ({
  id,
  ideaId: null,
  titulo: `Cita ${id}`,
  estado: 'propuesta',
  fecha: null,
  hora: null,
  pasos: {},
  ...over,
});
const fecha = (id: string, over: Partial<FrascoFecha> = {}): FrascoFecha => ({
  id,
  que: 'Aniversario',
  fecha: '2020-12-18',
  repite: 'anual',
  confirmada: true,
  origen: 'manual',
  ...over,
});

beforeEach(() => {
  clock = at('2026-12-02', '10:00');
  dirs = [];
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true });
  vi.restoreAllMocks();
});

describe('the file', () => {
  it('no file: an empty jar with the default settings, and the file is not made by itself', async () => {
    const s = setup();
    await s.send({ type: 'webviewReady' });
    const st = s.last();
    expect(st.type).toBe('frascoStatus');
    expect(st.data.ideas).toEqual([]);
    expect(st.data.ajustes).toEqual(defaultAjustes());
    expect(st.frasco).toBe('vacio');
    expect(st.brilla).toBe(false);
    expect(st.hoy).toBe('2026-12-02');
    clock = at('2026-12-07', '13:30'); // a Monday past the hour: notices in memory only
    await s.feature.tick();
    expect(s.last().data.avisos.length).toBeGreaterThan(0);
    expect(fs.existsSync(s.dataFile)).toBe(false);
  });

  it('the minimal valid file takes the default settings', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'frasco-'));
    dirs.push(dir);
    const f = path.join(dir, 'frasco.json');
    fs.writeFileSync(
      f,
      '{ "version": 1, "ideas": [], "citas": [], "fechas": [], "recuerdos": [], "avisos": [], "pasadas": [] }',
    );
    const r = readFrascoData(f);
    expect(r.roto).toBe(false);
    expect(r.data.ajustes.prefijoCita).toBe('Salida:');
    expect(r.data.ajustes.diasAntesFecha).toEqual([14, 3, 1]);
  });

  it('keeps the keys it does not know (root, settings, records), and leaves them out of the status', async () => {
    const s = setup(fakeGoogle(), {
      version: 1,
      otraCosa: { de: 'la app del celular' },
      ajustes: { horaAvisos: '09:00', nuevoAjuste: true },
      ideas: [{ ...idea('i-1'), colorPapel: 'rosa' }],
      citas: [],
      fechas: [],
      recuerdos: [],
      avisos: [],
      pasadas: [],
    });
    await s.send({ type: 'saveFrascoIdea', idea: idea('i-2') });
    const f = s.file();
    expect(f.otraCosa).toEqual({ de: 'la app del celular' });
    expect((f.ajustes as Raw).nuevoAjuste).toBe(true);
    expect((f.ajustes as Raw).horaAvisos).toBe('09:00');
    expect((f.ideas as Raw[])[0].colorPapel).toBe('rosa');
    expect((f.ideas as Raw[]).map((i) => i.id)).toEqual(['i-1', 'i-2']);
    // Editing the idea keeps its unknown key too.
    await s.send({ type: 'saveFrascoIdea', idea: idea('i-1', { nota: 'con fresas' }) });
    expect((s.file().ideas as Raw[])[0]).toMatchObject({ colorPapel: 'rosa', nota: 'con fresas' });
    const st = s.last();
    expect(st.data.ideas[0]).not.toHaveProperty('colorPapel');
    expect(st.data.ajustes).not.toHaveProperty('nuevoAjuste');
    expect(st.data).not.toHaveProperty('otraCosa');
  });

  it('keeps a backup of the previous file and never writes over one it cannot read', async () => {
    const s = setup();
    await s.send({ type: 'saveFrascoIdea', idea: idea('i-1') });
    expect(fs.existsSync(`${s.dataFile}.bak`)).toBe(false);
    await s.send({ type: 'saveFrascoIdea', idea: idea('i-2') });
    const bak = JSON.parse(fs.readFileSync(`${s.dataFile}.bak`, 'utf8')) as Raw;
    expect((bak.ideas as Raw[]).map((i) => i.id)).toEqual(['i-1']);

    const broken = setup(fakeGoogle(), '{ "version": 1, "ideas": [ {');
    await broken.send({ type: 'saveFrascoIdea', idea: idea('i-9') });
    expect(fs.readFileSync(broken.dataFile, 'utf8')).toBe('{ "version": 1, "ideas": [ {');
    expect(broken.last().error).toMatch(/frasco\.json/);
  });

  it.skipIf(process.platform === 'win32')('writes the file and its backup as 0600', async () => {
    const s = setup();
    await s.send({ type: 'saveFrascoIdea', idea: idea('i-1') });
    await s.send({ type: 'saveFrascoIdea', idea: idea('i-2') });
    expect(fs.statSync(s.dataFile).mode & 0o777).toBe(0o600);
    expect(fs.statSync(`${s.dataFile}.bak`).mode & 0o777).toBe(0o600);
  });
});

describe('ideas, dates and important days', () => {
  it('saves an idea, refuses an incomplete one and a repeated link', async () => {
    const s = setup();
    await s.send({ type: 'saveFrascoIdea', idea: idea('i-1') });
    expect(s.last().data.ideas).toHaveLength(1);
    expect(s.last().data.ideas[0].actualizado).toBe(new Date(clock).toISOString());
    await s.send({ type: 'saveFrascoIdea', idea: { ...idea('i-2'), titulo: '' } });
    expect(s.last().error).toBeTruthy();
    await s.send({ type: 'saveFrascoIdea', idea: idea('i-3', { link: idea('i-1').link }) });
    expect(s.last().error).toMatch(/ya está/);
    expect((s.file().ideas as Raw[]).map((i) => i.id)).toEqual(['i-1']);
  });

  it('notes when a date reaches each state, and a date that happened uses up its idea', async () => {
    const s = setup();
    await s.send({ type: 'saveFrascoIdea', idea: idea('i-1') });
    const t1 = new Date(clock).toISOString();
    await s.send({ type: 'saveFrascoCita', cita: cita('c-1', { ideaId: 'i-1' }) });
    expect(s.last().data.citas[0].pasos).toEqual({ propuesta: t1 });

    clock += 3_600_000;
    const t2 = new Date(clock).toISOString();
    await s.send({
      type: 'saveFrascoCita',
      cita: cita('c-1', { ideaId: 'i-1', estado: 'aprobada', fecha: '2026-12-12', hora: '19:30' }),
    });
    expect(s.last().data.citas[0].pasos).toEqual({ propuesta: t1, aprobada: t2 });

    // Editing without changing the state doesn't move the steps.
    clock += 60_000;
    await s.send({
      type: 'saveFrascoCita',
      cita: cita('c-1', { ideaId: 'i-1', estado: 'aprobada', fecha: '2026-12-12', lugar: 'centro' }),
    });
    expect(s.last().data.citas[0].pasos).toEqual({ propuesta: t1, aprobada: t2 });
    expect(s.last().data.ideas[0].estado).toBe('vigente');

    clock = at('2026-12-12', '23:00');
    await s.send({
      type: 'saveFrascoCita',
      cita: cita('c-1', { ideaId: 'i-1', estado: 'hecha', fecha: '2026-12-12' }),
    });
    const st = s.last();
    expect(st.data.citas[0].pasos.hecha).toBe(new Date(clock).toISOString());
    expect(st.data.ideas[0].estado).toBe('usada');
  });

  it('saves and deletes important days and memories, and marks a notice seen', async () => {
    const s = setup();
    await s.send({ type: 'saveFrascoFecha', fecha: fecha('f-1') });
    expect(s.last().data.fechas).toHaveLength(1);
    await s.send({ type: 'saveFrascoFecha', fecha: { ...fecha('f-2'), fecha: 'mañana' } });
    expect(s.last().error).toBeTruthy();
    await s.send({
      type: 'saveFrascoRecuerdo',
      recuerdo: { id: 'r-1', citaId: null, fecha: '2026-11-15', pie: 'Ramen', foto: null },
    });
    await s.send({
      type: 'saveFrascoRecuerdo',
      recuerdo: { id: 'r-2', fecha: '2026-11-15', pie: 'x', foto: '../fuera.jpg' },
    });
    expect(s.last().error).toBeTruthy();
    expect(s.last().data.recuerdos.map((r) => r.id)).toEqual(['r-1']);
    await s.send({ type: 'deleteFrascoRecuerdo', id: 'r-1' });
    await s.send({ type: 'deleteFrascoFecha', id: 'f-1' });
    expect(s.last().data.recuerdos).toEqual([]);
    expect(s.last().data.fechas).toEqual([]);
  });

  it('saves the settings, keeping what is not valid as it was', async () => {
    const s = setup();
    const ajustes: Partial<FrascoAjustes> = {
      ...defaultAjustes(),
      horaAvisos: '25:99',
      zonaHoraria: 'Marte/Base',
      diasEntreCitas: 21,
      contacto: 'Ejemplo',
    };
    await s.send({ type: 'saveFrascoAjustes', ajustes });
    const a = s.last().data.ajustes;
    expect(a.horaAvisos).toBe('13:00');
    expect(a.zonaHoraria).toBe('America/Mexico_City');
    expect(a.diasEntreCitas).toBe(21);
    expect(a.contacto).toBe('Ejemplo');
  });
});

describe('the papelito', () => {
  it('draws only current date ideas, never the one asked to skip, and only for the page that asked', async () => {
    const s = setup(fakeGoogle(), undefined, Math.random);
    for (const i of [
      idea('i-1'),
      idea('i-2'),
      idea('i-3', { estado: 'archivada' }),
      idea('i-4', { esCita: 'revisar' }),
      idea('i-5', { estado: 'usada' }),
    ])
      await s.send({ type: 'saveFrascoIdea', idea: i });
    const other: FrascoStatus[] = [];
    const otherClient: FeatureClient = {
      privileged: true,
      send: (m) => other.push(m as unknown as FrascoStatus),
    };
    s.feature.connect?.(otherClient);
    const drawn = new Set<string>();
    for (let k = 0; k < 40; k++) {
      await s.send({ type: 'drawFrascoPapelito' });
      drawn.add(s.last().papelito as string);
    }
    expect([...drawn].sort()).toEqual(['i-1', 'i-2']);
    for (let k = 0; k < 10; k++) {
      await s.send({ type: 'drawFrascoPapelito', sinId: 'i-1' });
      expect(s.last().papelito).toBe('i-2');
    }
    expect(other.some((m) => m.papelito)).toBe(false);
  });

  it('pure: nothing to draw, or only the skipped one', () => {
    expect(sacarPapelito([], undefined, () => 0.5)).toBeNull();
    expect(sacarPapelito([idea('i-1')], 'i-1', () => 0.5)).toBeNull();
    expect(sacarPapelito([idea('i-1')], undefined, () => 0.999)?.id).toBe('i-1');
  });
});

describe('the Salida in the shared calendar', () => {
  async function approved() {
    const s = setup();
    await s.send({
      type: 'saveFrascoCita',
      cita: cita('c-1', { titulo: 'Picnic en el parque', estado: 'aprobada', fecha: '2026-12-12', hora: '17:00' }),
    });
    return s;
  }

  it('creates nothing without a preview, nor with a text different from it', async () => {
    const s = await approved();
    await s.send({ type: 'createFrascoSalida', citaId: 'c-1', texto: 'Salida: Picnic en el parque' });
    expect(s.last().error).toBeTruthy();
    await s.send({ type: 'previewFrascoSalida', citaId: 'c-1' });
    expect(s.last().salidaPreview).toEqual({
      citaId: 'c-1',
      calendario: 'Nosotros',
      texto: 'Salida: Picnic en el parque',
      fecha: '2026-12-12',
      hora: '17:00',
    });
    await s.send({ type: 'createFrascoSalida', citaId: 'c-1', texto: 'Salida: Otra cosa' });
    expect(s.last().error).toMatch(/cambió/);
    expect(s.g.writes()).toEqual([]);
  });

  it('creates the event with the exact text, once, and keeps its id', async () => {
    const s = await approved();
    await s.send({ type: 'previewFrascoSalida', citaId: 'c-1' });
    await s.send({ type: 'createFrascoSalida', citaId: 'c-1', texto: 'Salida: Picnic en el parque' });
    const st = s.last();
    expect(st.error).toBeUndefined();
    expect(s.g.writes()).toHaveLength(1);
    const ev = [...s.g.events.values()][0];
    expect(ev.calendarId).toBe('cal-nos');
    expect(ev.summary).toBe('Salida: Picnic en el parque');
    expect(ev.start).toEqual({ dateTime: '2026-12-12T17:00:00', timeZone: 'America/Mexico_City' });
    expect(((ev.extendedProperties as Raw).private as Raw)[OWNER_MARK_KEY]).toBe('c-1');
    expect(st.data.citas[0].eventoId).toBe(ev.id);
    expect(st.salidaPreview).toBeUndefined();
    expect(st.proximaCita).toEqual({ titulo: 'Picnic en el parque', fecha: '2026-12-12', dias: 10 });
    // Again: refused, nothing more written.
    await s.send({ type: 'previewFrascoSalida', citaId: 'c-1' });
    await s.send({ type: 'createFrascoSalida', citaId: 'c-1', texto: 'Salida: Picnic en el parque' });
    expect(s.last().error).toMatch(/ya está/);
    expect(s.g.writes()).toHaveLength(1);
  });

  it('a date edited after its preview needs a new one', async () => {
    const s = await approved();
    await s.send({ type: 'previewFrascoSalida', citaId: 'c-1' });
    await s.send({
      type: 'saveFrascoCita',
      cita: cita('c-1', { titulo: 'Cena', estado: 'aprobada', fecha: '2026-12-12' }),
    });
    await s.send({ type: 'createFrascoSalida', citaId: 'c-1', texto: 'Salida: Picnic en el parque' });
    expect(s.last().error).toBeTruthy();
    expect(s.g.writes()).toEqual([]);
  });

  it('a date that is not approved has no preview', async () => {
    const s = setup();
    await s.send({ type: 'saveFrascoCita', cita: cita('c-1', { fecha: '2026-12-12' }) });
    await s.send({ type: 'previewFrascoSalida', citaId: 'c-1' });
    expect(s.last().salidaPreview).toBeUndefined();
    expect(s.last().error).toMatch(/aprueba/);
  });
});

describe('important days from the calendars', () => {
  it('reads birthdays and anniversaries unconfirmed, once per event, and never one the owner deleted', async () => {
    const g = fakeGoogle();
    g.addEvent('cal-nos', 'Cumpleaños de Ejemplo', '2027-03-10', 'serie-1');
    g.addEvent('cal-nos', 'Cumpleaños de Ejemplo', '2027-12-30', 'serie-1');
    g.addEvent('cal-nos', 'Salida: cena de aniversario', '2026-12-20');
    g.addEvent('cal-nos', 'Dentista', '2026-12-21');
    g.addEvent('cal-nos', 'Aniversario', '2027-02-14');
    const s = setup(g, { version: 1 });
    await s.feature.sync();
    let fechas = s.last().data.fechas;
    expect(fechas.map((f) => f.que).sort()).toEqual(['Aniversario', 'Cumpleaños de Ejemplo']);
    expect(fechas.every((f) => !f.confirmada && f.origen === 'calendario')).toBe(true);
    expect(fechas.find((f) => f.que.startsWith('Cumple'))).toMatchObject({
      repite: 'anual',
      eventoId: 'serie-1',
    });
    await s.feature.sync();
    expect(s.last().data.fechas).toHaveLength(2);
    // Unconfirmed: no countdown.
    expect(s.last().proximaFecha).toBeUndefined();
    const aniv = fechas.find((f) => f.que === 'Aniversario') as FrascoFecha;
    await s.send({ type: 'deleteFrascoFecha', id: aniv.id });
    await s.feature.sync();
    fechas = s.last().data.fechas;
    expect(fechas.map((f) => f.que)).toEqual(['Cumpleaños de Ejemplo']);
    expect(s.g.writes()).toEqual([]);
  });
});

describe('notices (pure)', () => {
  const base = {
    ajustes: defaultAjustes(),
    ideas: [idea('i-1')],
    citas: [] as FrascoCita[],
    fechas: [] as FrascoFecha[],
    avisos: [],
    ahora: '2026-12-04T19:00:00.000Z',
    salidas: [],
    random: () => 0,
  };
  const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

  it('a date notice on the Friday when nothing is planned', () => {
    const out = calcularAvisos({ ...base, hoy: '2026-12-04' });
    const c = out.find((a) => a.tipo === 'cita');
    expect(c).toMatchObject({ id: 'cita-2026-12-04', ideaId: 'i-1', visto: null });
    expect(c?.texto).toContain('Idea i-1');
    // Not on another day.
    expect(calcularAvisos({ ...base, hoy: '2026-12-03' }).some((a) => a.tipo === 'cita')).toBe(false);
  });

  it('no date notice with a Salida in the next days, an approved date, or a recent one', () => {
    const hoy = '2026-12-04';
    const conSalida = calcularAvisos({ ...base, hoy, salidas: [{ titulo: 'x', fecha: '2026-12-06' }] });
    expect(conSalida.some((a) => a.tipo === 'cita')).toBe(false);
    const aprobada = calcularAvisos({
      ...base,
      hoy,
      citas: [cita('c-1', { estado: 'aprobada', fecha: '2026-12-10' })],
    });
    expect(aprobada.some((a) => a.tipo === 'cita')).toBe(false);
    const reciente = calcularAvisos({
      ...base,
      hoy,
      citas: [cita('c-1', { estado: 'calificada', fecha: '2026-11-28' })],
    });
    expect(reciente.some((a) => a.tipo === 'cita')).toBe(false);
    const vieja = calcularAvisos({
      ...base,
      hoy,
      citas: [cita('c-1', { estado: 'hecha', fecha: '2026-11-20' })],
    });
    expect(vieja.some((a) => a.tipo === 'cita')).toBe(true);
    // A Salida further than a week doesn't count.
    const lejos = calcularAvisos({ ...base, hoy, salidas: [{ titulo: 'x', fecha: '2026-12-20' }] });
    expect(lejos.some((a) => a.tipo === 'cita')).toBe(true);
  });

  it('important days 14, 3 and 1 days before, every year; unconfirmed ones say nothing', () => {
    const f = fecha('f-aniv', { fecha: '2020-12-18' });
    const on = (hoy: string, fechas = [f]) =>
      calcularAvisos({ ...base, hoy, fechas }).filter((a) => a.tipo === 'fecha');
    expect(ids(on('2026-12-04'))).toEqual(['fecha-f-aniv-2026-12-04']);
    expect(on('2026-12-04')[0].texto).toContain('En 14 días');
    expect(on('2026-12-15')).toHaveLength(1);
    expect(on('2026-12-17')[0].texto).toContain('Mañana');
    expect(on('2026-12-16')).toHaveLength(0);
    expect(on('2027-12-04')).toHaveLength(1); // next year too
    expect(on('2026-12-17', [{ ...f, confirmada: false }])).toHaveLength(0);
    expect(on('2026-12-17', [{ ...f, repite: 'no' }])).toHaveLength(0); // a one-off in 2020 is gone
    expect(proximaOcurrencia({ fecha: '2020-02-29', repite: 'anual' }, '2027-01-10')).toBe('2027-02-28');
    expect(proximaOcurrencia({ fecha: '2026-01-31', repite: 'mensual' }, '2026-02-01')).toBe('2026-02-28');
  });

  it('one small gesture a week, on a stable day', () => {
    for (const lunes of ['2026-11-30', '2026-12-07', '2026-12-14']) {
      const got: string[] = [];
      let avisos: ReturnType<typeof calcularAvisos> = [];
      for (let d = 0; d < 7; d++) {
        const hoy = new Date(Date.parse(`${lunes}T00:00:00Z`) + d * 86_400_000)
          .toISOString()
          .slice(0, 10);
        const out = calcularAvisos({ ...base, ideas: [], hoy, avisos }).filter(
          (a) => a.tipo === 'detallito',
        );
        avisos = [...avisos, ...out];
        got.push(...ids(out));
      }
      expect(got).toEqual([`detallito-${diaDetallito(lunes)}`]);
      expect(diaDetallito(lunes) >= lunes).toBe(true);
    }
  });

  it('ids are stable: working them out again the same day makes nothing new', () => {
    const input = { ...base, hoy: '2026-12-07', fechas: [fecha('f-1', { fecha: '2020-12-08' })] };
    const first = calcularAvisos(input);
    expect(ids(first)).toEqual(expect.arrayContaining(['resumen-2026-12-07', 'fecha-f-1-2026-12-07']));
    expect(new Set(ids(first)).size).toBe(first.length);
    expect(calcularAvisos({ ...input, avisos: first })).toEqual([]);
    expect(first.find((a) => a.tipo === 'resumen')?.texto).toBe(
      'El frasco tiene 1 idea vigente, 0 por revisar.',
    );
  });

  it('how full the jar looks', () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => idea(`i-${i}`));
    expect(nivelFrasco(many(0))).toBe('vacio');
    expect(nivelFrasco(many(1))).toBe('vacio');
    expect(nivelFrasco(many(2))).toBe('medio');
    expect(nivelFrasco(many(5))).toBe('medio');
    expect(nivelFrasco(many(6))).toBe('lleno');
    expect(nivelFrasco([...many(1), idea('x', { esCita: 'revisar' }), idea('y', { estado: 'archivada' })])).toBe(
      'vacio',
    );
  });
});

describe('notices on the timer', () => {
  it('waits for the hour, works them out once a day, glows until the date notice is seen', async () => {
    const s = setup(fakeGoogle(), { version: 1, ideas: [idea('i-1')] });
    clock = at('2026-12-04', '12:59'); // Friday, before the hour
    await s.feature.tick();
    expect(s.feature.archivo().avisos).toEqual([]);
    clock = at('2026-12-04', '13:01');
    await s.feature.tick();
    const avisos = s.feature.archivo().avisos;
    expect(avisos.some((a) => a.id === 'cita-2026-12-04')).toBe(true);
    expect(s.last().brilla).toBe(true);
    expect((s.file().avisos as Raw[]).length).toBe(avisos.length);
    const reads = s.g.calls.length;
    clock = at('2026-12-04', '18:00');
    await s.feature.tick();
    expect(s.g.calls.length).toBe(reads); // once a day
    await s.send({ type: 'seenFrascoAviso', id: 'cita-2026-12-04' });
    expect(s.last().brilla).toBe(false);
  });

  it('no date notice when the shared calendar already has a Salida this week', async () => {
    const g = fakeGoogle();
    g.addEvent('cal-nos', 'Salida: Cine', '2026-12-05');
    const s = setup(g, { version: 1, ideas: [idea('i-1')] });
    clock = at('2026-12-04', '13:30');
    await s.feature.tick();
    expect(s.feature.archivo().avisos.some((a) => a.tipo === 'cita')).toBe(false);
    expect(s.last().proximaCita).toEqual({ titulo: 'Cine', fecha: '2026-12-05', dias: 1 });
  });
});

describe('photos', () => {
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);

  it('takes an image with the token, serves it back, and refuses the rest', async () => {
    const s = setup();
    const app = Fastify();
    s.feature.registerRoutes?.(app);
    await app.ready();
    const post = (payload: Buffer, url = '/api/frasco/fotos?token=tok', type = 'image/png') =>
      app.inject({ method: 'POST', url, headers: { 'content-type': type }, payload });
    expect((await post(png, '/api/frasco/fotos')).statusCode).toBe(401);
    expect((await post(png, '/api/frasco/fotos?token=otro')).statusCode).toBe(401);
    expect((await post(Buffer.from('<html>no</html>'))).statusCode).toBe(415);
    const ok = await post(png);
    expect(ok.statusCode).toBe(200);
    const foto = (ok.json() as { foto: string }).foto;
    expect(foto).toMatch(/^2026-12-02-[0-9a-f]{8}\.png$/);
    const got = await app.inject({ url: `/api/frasco/fotos/${foto}?token=tok` });
    expect(got.statusCode).toBe(200);
    expect(got.headers['content-type']).toBe('image/png');
    expect(got.rawPayload.equals(png)).toBe(true);
    expect((await app.inject({ url: `/api/frasco/fotos/${foto}` })).statusCode).toBe(401);
    expect(
      (await app.inject({ url: `/api/frasco/fotos/..%2Ffrasco.json?token=tok` })).statusCode,
    ).toBe(404);
    await app.close();
  });
});

describe('privilege', () => {
  it('a page without the token gets nothing and changes nothing', async () => {
    const s = setup();
    const got: Raw[] = [];
    const guest: FeatureClient = { privileged: false, send: (m) => got.push(m) };
    s.feature.connect?.(guest);
    expect(s.feature.handleClientMessage?.({ type: 'webviewReady' }, guest)).toBe(false);
    expect(s.feature.handleClientMessage?.({ type: 'saveFrascoIdea', idea: idea('i-1') }, guest)).toBe(
      true,
    );
    await s.feature.idle();
    expect(got).toEqual([]);
    expect(fs.existsSync(s.dataFile)).toBe(false);
  });
});
