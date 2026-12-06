/**
 * From the documents read to what the room, its panel and the HQ see (features/farmacia). Pure: it gets what was read
 * and the moment, never reads anything itself.
 *
 * The hard rule lives here too, a second time after the sources: only what is shared and what is personal to the
 * office's owner gets out. Another member's personal medicine (its box in the household included), its intakes and
 * its shopping rows are dropped, and no uid ever goes into the result.
 */
import type {
  FarmaciaAviso,
  FarmaciaCompra,
  FarmaciaCuarto,
  FarmaciaEstante,
  FarmaciaMed,
  FarmaciaNivel,
  FarmaciaToma,
} from '../../../core/src/messages.js';
import {
  alcance,
  cantidad,
  diaDe,
  dosis,
  esDiario,
  esHora,
  estadoCaducidad,
  horaDe,
  porTomaTexto,
  proximoDia,
  sumarDias,
  tocaEl,
  ultimoDiaDelMes,
} from '../core/botiquin.js';
import type { Doc } from './fuentes.js';

/** Everything one read brings. `propio*` come only from the owner's private space. */
export interface Lectura {
  dueno: string | null;
  medsHogar: Doc[];
  medsPropios: Doc[];
  tomasHogar: Doc[];
  tomasPropias: Doc[];
  comprasHogar: Doc[];
  comprasPropias: Doc[];
  miembros: Doc[];
}

export interface Botiquin {
  dueno?: string;
  ultimoCambio?: string;
  meds: FarmaciaMed[];
  tomas: FarmaciaToma[];
  compras: FarmaciaCompra[];
  avisos: FarmaciaAviso[];
  cuarto: FarmaciaCuarto;
}

/** Days of intakes read back for the pill box (today and the 6 before). */
export const DIAS_PASTILLERO = 7;
/** A bought row stays in the list (struck through) this long. */
const COMPRADO_VISIBLE_MS = 24 * 60 * 60 * 1000;
const MINIATURA_MAX = 70_000;

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const vivo = (d: Doc): boolean => d.deleted !== true;
const pad = (n: number): string => String(n).padStart(2, '0');

const VISIBILIDADES = ['SHARED', 'PERSONAL_BOX', 'PERSONAL_HIDDEN'];
/** The level of a medicine; anything not understood is treated as personal (the safe side). */
const nivel = (d: Doc): string =>
  VISIBILIDADES.includes(str(d.visibility)) ? str(d.visibility) : 'PERSONAL_HIDDEN';

/**
 * The medicines the office may see, by id: the household's shared ones, and the owner's own (their full private copy
 * wins over their box). Any personal one whose owner isn't the office's is left out, wherever it was found.
 */
export function medsVisibles(l: Lectura): Map<string, Doc> {
  const out = new Map<string, Doc>();
  for (const m of l.medsHogar) {
    if (!vivo(m) || !str(m.name)) continue;
    // Pets' medicines are always shared (the app enforces it); a pet's one marked personal is still personal here
    if (nivel(m) === 'SHARED') out.set(m.id, m);
    else if (l.dueno && str(m.ownerUid) === l.dueno) out.set(m.id, m);
  }
  if (l.dueno)
    for (const m of l.medsPropios) {
      // Their private space only has their own; anything else there is not trusted
      if (!vivo(m) || !str(m.name) || str(m.ownerUid) !== l.dueno) continue;
      out.set(m.id, m);
    }
  return out;
}

const REPETICION: Record<string, [string, string]> = {
  DAYS: ['día', 'días'],
  WEEKS: ['semana', 'semanas'],
  MONTHS: ['mes', 'meses'],
};

/** "cada mes", "cada 3 días", "cada 2 semanas"; undefined when it is every day. */
export function repeticionTexto(m: Doc): string | undefined {
  if (esDiario({ repeatEvery: num(m.repeatEvery), repeatUnit: str(m.repeatUnit) || null }))
    return undefined;
  const cada = Math.max(1, Math.floor(num(m.repeatEvery) ?? 1));
  const u = REPETICION[str(m.repeatUnit)] ?? REPETICION.DAYS;
  return cada === 1 ? `cada ${u[0]}` : `cada ${cada} ${u[1]}`;
}

function nivelDe(m: Doc): number | undefined {
  const q = num(m.quantity);
  if (q === null) return undefined;
  // Against a full box when the app knows it (packageSize); otherwise against three times the low-stock warning
  const caja = num(m.packageSize);
  const lleno = caja !== null && caja > 0 ? caja : Math.max(1, num(m.lowStockThreshold) ?? 1) * 3;
  return Math.max(0, Math.min(1, q / lleno));
}

function repeticionDe(m: Doc) {
  return {
    repeatEvery: num(m.repeatEvery),
    repeatUnit: str(m.repeatUnit) || null,
    repeatStart: str(m.repeatStart) || null,
    createdAt: num(m.createdAt),
  };
}

const horariosDe = (m: Doc): string[] =>
  (Array.isArray(m.reminderTimes) ? m.reminderTimes : []).filter(esHora).sort();

function armarMed(m: Doc, nombreDueno: string | undefined, ahora: number): FarmaciaMed {
  const hoy = diaDe(ahora);
  const personal = nivel(m) !== 'SHARED';
  // A box: the household's PERSONAL_BOX document, with no dose, schedule or patient
  const caja = nivel(m) === 'PERSONAL_BOX' && !('reminderTimes' in m) && !('patientName' in m);
  const mascota = str(m.patientCategory) === 'PET';
  // The house (HOUSEHOLD): what belongs to everyone, with no patient. Old phones wrote it as HUMAN without a name.
  const deLaCasa = str(m.patientCategory) === 'HOUSEHOLD' && !personal;
  const paciente = deLaCasa
    ? 'Casa'
    : str(m.patientName).trim() || (personal ? (nombreDueno ?? 'Yo') : 'Casa');
  const estante: FarmaciaEstante = mascota
    ? 'mascotas'
    : deLaCasa
      ? 'casa'
      : personal || (nombreDueno !== undefined && paciente === nombreDueno)
        ? 'dueno'
        : 'casa';
  const anio = num(m.expiryYear) ?? 0;
  const mes = num(m.expiryMonth) ?? 1;
  const q = num(m.quantity);
  const umbral = num(m.lowStockThreshold);
  const horarios = horariosDe(m);
  const enTratamiento = m.inTreatment === true;
  const rep = repeticionDe(m);
  const toca = enTratamiento && horarios.length > 0 && tocaEl(rep, hoy);
  const a = alcance(
    {
      ...rep,
      quantity: q,
      amountPerIntake: num(m.amountPerIntake),
      reminderTimes: horarios,
      inTreatment: enTratamiento,
    },
    ahora,
  );
  const texto = repeticionTexto(m);
  const miniatura = str(m.thumbnail);
  const tamanoCaja = num(m.packageSize);
  const nv = nivelDe(m);
  return {
    id: m.id,
    nombre: str(m.name).trim(),
    ...(dosis(str(m.dosageValue), str(m.dosageUnit))
      ? { dosis: dosis(str(m.dosageValue), str(m.dosageUnit)) }
      : {}),
    paciente,
    estante,
    mascota,
    personal,
    caja,
    caduca: `${pad(mes)}/${anio}`,
    caducidad: estadoCaducidad(anio, mes, ahora),
    ...(q !== null ? { cantidad: q } : {}),
    ...(str(m.quantityUnit) ? { unidad: str(m.quantityUnit) } : {}),
    ...(tamanoCaja !== null && tamanoCaja > 0 ? { tamanoCaja } : {}),
    ...(umbral !== null ? { umbral } : {}),
    ...(num(m.amountPerIntake) !== null ? { porToma: num(m.amountPerIntake) as number } : {}),
    ...(nv !== undefined ? { nivel: Math.round(nv * 100) / 100 } : {}),
    bajo: q !== null && umbral !== null && q <= umbral,
    horarios,
    ...(caja ? {} : { enTratamiento }),
    ...(texto ? { repeticion: texto } : {}),
    tocaHoy: toca,
    ...(texto && enTratamiento && horarios.length
      ? { proxima: proximoDia(rep, hoy) ?? undefined }
      : {}),
    ...(a ? { alcanzaDias: a.dias, ...(a.hasta ? { alcanzaHasta: a.hasta } : {}) } : {}),
    ...(miniatura && miniatura.length <= MINIATURA_MAX && /^[A-Za-z0-9+/=]+$/.test(miniatura)
      ? { miniatura }
      : {}),
  };
}

/** The intakes of the visible medicines, alive, with a valid moment. */
function tomasVisibles(l: Lectura, meds: Map<string, Doc>): Doc[] {
  const out: Doc[] = [];
  const ids = new Set<string>();
  for (const t of [...l.tomasHogar, ...(l.dueno ? l.tomasPropias : [])]) {
    if (!vivo(t) || ids.has(t.id) || num(t.takenAt) === null) continue;
    if (!meds.has(str(t.medicationId))) continue;
    ids.add(t.id);
    out.push(t);
  }
  return out;
}

const nombreConDosis = (m: FarmaciaMed): string => (m.dosis ? `${m.nombre} ${m.dosis}` : m.nombre);

function armarTomasDeHoy(
  meds: FarmaciaMed[],
  docs: Map<string, Doc>,
  tomas: Doc[],
  ahora: number,
): FarmaciaToma[] {
  const hoy = diaDe(ahora);
  const ya = horaDe(ahora);
  const deHoy = tomas.filter((t) => diaDe(num(t.takenAt) as number) === hoy);
  const usadas = new Set<string>();
  const out: FarmaciaToma[] = [];
  const base = (m: FarmaciaMed) => ({
    medId: m.id,
    nombre: m.nombre,
    ...(m.dosis ? { dosis: m.dosis } : {}),
    paciente: m.paciente,
    ...(m.porToma !== undefined ? { porToma: porTomaTexto(m.porToma, m.unidad) } : {}),
  });
  const hecha = (t: Doc) => ({
    tomadaA: horaDe(num(t.takenAt) as number),
    ...(str(t.takenByName).trim() ? { quien: str(t.takenByName).trim() } : {}),
  });

  for (const m of meds) {
    if (!m.tocaHoy) continue;
    const suyas = deHoy
      .filter((t) => str(t.medicationId) === m.id)
      .sort((a, b) => (num(a.takenAt) as number) - (num(b.takenAt) as number));
    for (const hora of m.horarios) {
      // The intake that answered this reminder; else one taken without a reminder, near enough in order
      const t =
        suyas.find((x) => !usadas.has(x.id) && str(x.scheduledTime) === hora) ??
        suyas.find(
          (x) =>
            !usadas.has(x.id) &&
            !esHora(x.scheduledTime) &&
            horaDe(num(x.takenAt) as number) >= sumarHoras(hora, -3),
        );
      if (t) {
        usadas.add(t.id);
        out.push({ clave: `${m.id}@${hora}`, ...base(m), hora, estado: 'hecha', ...hecha(t) });
      } else {
        out.push({
          clave: `${m.id}@${hora}`,
          ...base(m),
          hora,
          estado: hora < ya ? 'atrasada' : 'pendiente',
        });
      }
    }
  }
  // Intakes of today that answer no reminder (taken "when needed"): done, at their own time
  for (const t of deHoy) {
    if (usadas.has(t.id)) continue;
    const m = meds.find((x) => x.id === str(t.medicationId));
    if (!m || !docs.has(m.id)) continue;
    out.push({ clave: `t:${t.id}`, ...base(m), estado: 'hecha', ...hecha(t) });
  }
  const orden = (x: FarmaciaToma) => x.hora ?? x.tomadaA ?? '99:99';
  return out.sort(
    (a, b) => orden(a).localeCompare(orden(b)) || a.nombre.localeCompare(b.nombre, 'es'),
  );
}

function sumarHoras(hora: string, h: number): string {
  const [hh, mm] = hora.split(':').map(Number);
  const t = Math.max(0, Math.min(23 * 60 + 59, hh * 60 + mm + h * 60));
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}

const MOTIVO: Record<string, FarmaciaCompra['motivo']> = {
  LOW_STOCK: 'seAcaba',
  EXPIRING: 'caduca',
  EXPIRED: 'caducado',
};

function armarCompras(l: Lectura, meds: Map<string, FarmaciaMed>, ahora: number): FarmaciaCompra[] {
  const vistas = new Set<string>();
  const out: FarmaciaCompra[] = [];
  for (const c of [...l.comprasHogar, ...(l.dueno ? l.comprasPropias : [])]) {
    if (!vivo(c) || vistas.has(c.id) || !str(c.name).trim()) continue;
    const comprado = c.checked === true;
    const cuando = num(c.checkedAt);
    if (comprado && (cuando === null || ahora - cuando > COMPRADO_VISIBLE_MS)) continue;
    const auto = str(c.source) === 'AUTO';
    const m = auto ? meds.get(str(c.medicationId)) : undefined;
    // A row the app made for a medicine the office can't see (another member's personal one): never shown
    if (auto && !m) continue;
    vistas.add(c.id);
    const motivo: FarmaciaCompra['motivo'] = auto ? (MOTIVO[str(c.reason)] ?? 'seAcaba') : 'aMano';
    const nombre = m ? nombreConDosis(m) : str(c.name).trim();
    let detalle: string | undefined;
    let nota: string | undefined;
    if (m) {
      const partes = [m.paciente, ...(m.personal ? ['personal'] : [])];
      if (motivo === 'seAcaba' && m.cantidad !== undefined)
        partes.push(`quedan ${cantidad(m.cantidad, m.unidad)}`);
      if (motivo === 'caduca' && m.cantidad !== undefined)
        partes.push(`quedan ${cantidad(m.cantidad, m.unidad)}`);
      detalle = partes.join(' · ');
      nota =
        motivo === 'seAcaba'
          ? m.umbral !== undefined
            ? `avisa con ${cantidad(m.umbral)} o menos`
            : undefined
          : motivo === 'caduca'
            ? `caduca ${m.caduca}`
            : `caducó ${m.caduca}`;
    }
    out.push({
      id: c.id,
      nombre,
      motivo,
      ...(m ? { paciente: m.paciente, personal: m.personal } : {}),
      ...(detalle ? { detalle } : {}),
      ...(comprado ? { nota: 'comprado hoy' } : nota ? { nota } : {}),
      comprado,
      enLista: false,
    });
  }
  const ORDEN = ['seAcaba', 'caduca', 'caducado', 'aMano'];
  return out.sort(
    (a, b) =>
      ORDEN.indexOf(a.motivo) - ORDEN.indexOf(b.motivo) ||
      Number(a.comprado) - Number(b.comprado) ||
      a.nombre.localeCompare(b.nombre, 'es'),
  );
}

function armarAvisos(meds: FarmaciaMed[], tomas: FarmaciaToma[], hoy: string): FarmaciaAviso[] {
  const out: FarmaciaAviso[] = [];
  for (const t of tomas) {
    if (t.estado === 'hecha' || !t.hora) continue;
    out.push({
      clave: `toma:${t.clave}`,
      tipo: t.estado === 'atrasada' ? 'sinMarcar' : 'toma',
      dia: hoy,
      hora: t.hora,
      titulo: `${t.dosis ? `${t.nombre} ${t.dosis}` : t.nombre} · ${t.paciente}`,
      ...(t.estado === 'atrasada' ? { detalle: 'sin marcar' } : {}),
    });
  }
  for (const m of meds) {
    if (m.bajo && m.cantidad !== undefined)
      out.push({
        clave: `bajo:${m.id}`,
        tipo: 'seAcaba',
        dia: hoy,
        titulo: `Se está acabando: ${nombreConDosis(m)} · ${m.paciente}`,
        detalle: `quedan ${cantidad(m.cantidad, m.unidad)}`,
      });
    if (m.caducidad === 'caducado')
      out.push({
        clave: `cad:${m.id}`,
        tipo: 'caducado',
        dia: hoy,
        titulo: `Ya caducó: ${nombreConDosis(m)} · ${m.paciente}`,
      });
    else if (m.caducidad === 'pronto') {
      const [mes, anio] = m.caduca.split('/').map(Number);
      out.push({
        clave: `cad:${m.id}`,
        tipo: 'caduca',
        dia: ultimoDiaDelMes(anio, mes),
        titulo: `Caduca: ${nombreConDosis(m)} · ${m.paciente}`,
      });
    }
  }
  return out;
}

function nivelEstante(meds: FarmaciaMed[]): FarmaciaNivel {
  if (meds.length === 0) return 'vacio';
  const niveles = meds.map((m) => m.nivel).filter((n): n is number => n !== undefined);
  if (niveles.length === 0) return 'lleno';
  const prom = niveles.reduce((a, b) => a + b, 0) / niveles.length;
  return prom > 0.66 ? 'lleno' : prom > 0.33 ? 'medio' : 'vacio';
}

function armarSemana(
  docs: Map<string, Doc>,
  meds: FarmaciaMed[],
  tomas: Doc[],
  hoyTomas: FarmaciaToma[],
  hoy: string,
): FarmaciaCuarto['semana'] {
  const out: FarmaciaCuarto['semana'] = [];
  for (let i = DIAS_PASTILLERO - 1; i >= 1; i--) {
    const dia = sumarDias(hoy, -i);
    let tocan = 0;
    let faltan = 0;
    for (const m of meds) {
      const d = docs.get(m.id);
      if (!d || d.inTreatment !== true || m.horarios.length === 0 || !tocaEl(repeticionDe(d), dia))
        continue;
      // Before it existed it rang nowhere
      const creado = num(d.createdAt);
      if (creado !== null && diaDe(creado) > dia) continue;
      const hechas = tomas.filter(
        (t) => str(t.medicationId) === m.id && diaDe(num(t.takenAt) as number) === dia,
      ).length;
      tocan += m.horarios.length;
      faltan += Math.max(0, m.horarios.length - hechas);
    }
    out.push(tocan === 0 ? 'nada' : faltan === 0 ? 'completo' : 'incompleto');
  }
  const conHora = hoyTomas.filter((t) => t.hora);
  out.push(
    conHora.length === 0 ? 'nada' : conHora.every((t) => t.estado === 'hecha') ? 'completo' : 'hoy',
  );
  return out;
}

/** The whole cabinet for this moment. */
export function armarBotiquin(l: Lectura, ahora: number): Botiquin {
  const hoy = diaDe(ahora);
  const docs = medsVisibles(l);
  const yo = l.dueno ? l.miembros.find((m) => m.id === l.dueno) : undefined;
  const nombreDueno = yo && str(yo.displayName).trim() ? str(yo.displayName).trim() : undefined;
  const meds = [...docs.values()]
    .map((m) => armarMed(m, nombreDueno, ahora))
    .sort(
      (a, b) =>
        ESTANTES.indexOf(a.estante) - ESTANTES.indexOf(b.estante) ||
        a.nombre.localeCompare(b.nombre, 'es'),
    );
  const porId = new Map(meds.map((m) => [m.id, m]));
  const tomasDocs = tomasVisibles(l, docs);
  const tomas = armarTomasDeHoy(meds, docs, tomasDocs, ahora);
  const compras = armarCompras(l, porId, ahora);
  const avisos = armarAvisos(meds, tomas, hoy);
  const ultimo = Math.max(0, ...[...docs.values(), ...tomasDocs].map((d) => num(d.updatedAt) ?? 0));
  const deEstante = (e: FarmaciaEstante) => meds.filter((m) => m.estante === e);
  return {
    ...(nombreDueno ? { dueno: nombreDueno } : {}),
    ...(ultimo > 0 ? { ultimoCambio: new Date(ultimo).toISOString() } : {}),
    meds,
    tomas,
    compras,
    avisos,
    cuarto: {
      anaqueles: {
        dueno: nivelEstante(deEstante('dueno')),
        mascotas: nivelEstante(deEstante('mascotas')),
        casa: nivelEstante(deEstante('casa')),
      },
      alerta: meds.some((m) => m.caducidad !== 'vigente'),
      semana: armarSemana(docs, meds, tomasDocs, tomas, hoy),
      porComprar: compras.filter((c) => !c.comprado).length,
      tomaPendiente: tomas.some((t) => t.estado === 'atrasada'),
      mascotaPendiente: tomas.some(
        (t) => t.estado !== 'hecha' && porId.get(t.medId)?.mascota === true,
      ),
    },
  };
}

const ESTANTES: FarmaciaEstante[] = ['dueno', 'mascotas', 'casa'];

/** How many ms back the intakes are read: the pill box's days. */
export const desdeTomas = (ahora: number): number => {
  const d = new Date(ahora);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (DIAS_PASTILLERO - 1)).getTime();
};

/** "Comprar Omeprazol 20 mg": the HQ list's title of a shopping row. */
export const tituloLista = (c: Pick<FarmaciaCompra, 'nombre'>): string => `Comprar ${c.nombre}`;
