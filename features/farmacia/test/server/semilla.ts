/**
 * Test helpers (features/farmacia): the seed file as Firestore collections, a fake Firestore REST that records every
 * request, and a small seeder for a real emulator (the app's seeder is not on this machine). Only tests write.
 */
import * as fs from 'fs';
import * as path from 'path';

import { type Doc, resolverRelativo } from '../../server/fuentes.js';

export const DEMO = path.join(__dirname, '..', '..', 'demo', 'botiquin-demo.json');

type Raw = Record<string, unknown>;
const esObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Every collection of the seed by its path ("households/casa-demo/private/uid-sofia/medications" …). */
export function coleccionesDe(archivo: string, ahora: number): Map<string, Doc[]> {
  const raiz = JSON.parse(fs.readFileSync(archivo, 'utf8')) as Raw;
  const out = new Map<string, Doc[]>();
  const docsDe = (ruta: string, col: Raw) => {
    const docs: Doc[] = [];
    for (const [id, raw] of Object.entries(col)) {
      const d: Doc = { id };
      for (const [k, v] of Object.entries(raw as Raw)) {
        if (k === 'private') continue;
        d[k] = Array.isArray(v)
          ? v.map((x) => resolverRelativo(x, ahora))
          : resolverRelativo(v, ahora);
      }
      docs.push(d);
    }
    out.set(ruta, docs);
  };
  const hogares = raiz.households as Raw;
  out.set(
    'households',
    Object.keys(hogares).map((id) => ({ id })),
  );
  for (const [hid, h] of Object.entries(hogares)) {
    for (const [col, v] of Object.entries(h as Raw)) {
      if (col === 'private') {
        for (const [uid, sub] of Object.entries(v as Raw))
          for (const [c2, v2] of Object.entries(sub as Raw))
            docsDe(`households/${hid}/private/${uid}/${c2}`, v2 as Raw);
      } else if (esObj(v)) docsDe(`households/${hid}/${col}`, v);
    }
  }
  return out;
}

/** A plain value as a Firestore REST value. */
export function aValor(v: unknown): Raw {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number')
    return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(aValor) } };
  return {
    mapValue: {
      fields: Object.fromEntries(Object.entries(v as Raw).map(([k, x]) => [k, aValor(x)])),
    },
  };
}

export const aCampos = (d: Doc): Raw =>
  Object.fromEntries(
    Object.entries(d)
      .filter(([k]) => k !== 'id')
      .map(([k, v]) => [k, aValor(v)]),
  );

export interface Pedido {
  url: string;
  method: string;
  body?: string;
}

/**
 * A fake Firestore emulator over the seed: answers collection GETs and :runQuery on intakes, and records every request.
 */
export function firestoreFalso(colecciones: Map<string, Doc[]>, proyecto = 'demo-pharmavibe') {
  const pedidos: Pedido[] = [];
  const base = `/v1/projects/${proyecto}/databases/(default)/documents/`;
  const nombre = (ruta: string, d: Doc) =>
    `projects/${proyecto}/databases/(default)/documents/${ruta}/${d.id}`;
  const responder = (cuerpo: unknown, status = 200) => ({
    ok: status === 200,
    status,
    json: async () => cuerpo,
  });
  const fetch = async (
    url: string,
    init: { method: string; headers: Record<string, string>; body?: string },
  ) => {
    pedidos.push({ url, method: init.method, ...(init.body ? { body: init.body } : {}) });
    const u = new URL(url);
    const ruta = decodeURIComponent(u.pathname).slice(base.length);
    if (init.method === 'POST' && ruta.endsWith(':runQuery')) {
      const padre = ruta.slice(0, -':runQuery'.length);
      const q = JSON.parse(init.body ?? '{}').structuredQuery;
      const col = q.from[0].collectionId as string;
      const desde = Number(q.where.fieldFilter.value.integerValue);
      const docs = (colecciones.get(`${padre}/${col}`) ?? []).filter(
        (d) => typeof d.takenAt === 'number' && d.takenAt >= desde,
      );
      return responder(
        docs.map((d) => ({ document: { name: nombre(`${padre}/${col}`, d), fields: aCampos(d) } })),
      );
    }
    if (init.method !== 'GET') return responder({}, 400);
    const docs = colecciones.get(ruta);
    if (!docs) return responder({});
    return responder({
      documents: docs.map((d) => ({ name: nombre(ruta, d), fields: aCampos(d) })),
    });
  };
  return { fetch, pedidos };
}

/** Seeds a real Firestore emulator through REST (tests only: the office never writes). */
export async function sembrarEmulador(
  host: string,
  proyecto: string,
  colecciones: Map<string, Doc[]>,
): Promise<void> {
  const base = `http://${host}/v1/projects/${proyecto}/databases/(default)/documents`;
  await fetch(`http://${host}/emulator/v1/projects/${proyecto}/databases/(default)/documents`, {
    method: 'DELETE',
  });
  for (const [ruta, docs] of colecciones) {
    for (const d of docs) {
      const r = await fetch(`${base}/${ruta}/${d.id}`, {
        method: 'PATCH',
        headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: aCampos(d) }),
      });
      if (!r.ok) throw new Error(`No pude sembrar ${ruta}/${d.id}: ${r.status}`);
    }
  }
}
