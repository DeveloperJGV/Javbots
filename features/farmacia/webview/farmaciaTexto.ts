/** How the pharmacy's panel reads (features/farmacia). Pure: everything comes in. */
import type {
  FarmaciaCompra,
  FarmaciaMed,
  FarmaciaStatus,
  FarmaciaToma,
} from '../../../core/src/messages.js';
import { cantidad, diasEntre, numero } from '../core/botiquin.js';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "14 dic" from "2026-12-14". */
export function fechaCorta(dia: string): string {
  const [, m, d] = dia.split('-').map(Number);
  return `${d} ${MESES[m - 1] ?? ''}`.trim();
}

/** "hoy", "mañana", "el 12 dic". */
export function cuandoTexto(dia: string, hoy: string): string {
  const n = diasEntre(hoy, dia);
  if (n === 0) return 'hoy';
  if (n === 1) return 'mañana';
  return `el ${fechaCorta(dia)}`;
}

const ORDEN_ESTANTE = { dueno: 0, mascotas: 2, casa: 3 } as const;

/** The patients of the cabinet, in the order the chips show them: the owner, people, pets, the house. */
export function pacientes(meds: readonly FarmaciaMed[]): string[] {
  const rango = (m: FarmaciaMed) =>
    m.estante === 'casa' && m.paciente !== 'Casa' ? 1 : ORDEN_ESTANTE[m.estante];
  const vistos = new Map<string, number>();
  for (const m of meds) if (!vistos.has(m.paciente)) vistos.set(m.paciente, rango(m));
  return [...vistos].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0], 'es')).map(([p]) => p);
}

export function filtrarMeds(
  meds: readonly FarmaciaMed[],
  paciente: string | null,
  caducidad: 'todas' | 'pronto' | 'caducadas',
): FarmaciaMed[] {
  return meds.filter(
    (m) =>
      (paciente === null || m.paciente === paciente) &&
      (caducidad === 'todas' ||
        (caducidad === 'pronto' && m.caducidad === 'pronto') ||
        (caducidad === 'caducadas' && m.caducidad === 'caducado')),
  );
}

export function caducidadTexto(m: Pick<FarmaciaMed, 'caducidad' | 'caduca'>): string {
  if (m.caducidad === 'caducado') return `Caducó ${m.caduca}`;
  if (m.caducidad === 'pronto') return `Caduca pronto`;
  return `Caduca ${m.caduca}`;
}

/** "Quedan 4.5 tabletas"; empty when the app doesn't count it. */
export function quedanTexto(m: Pick<FarmaciaMed, 'cantidad' | 'unidad' | 'tamanoCaja'>): string {
  if (m.cantidad === undefined) return '';
  // "Quedan 9 de 21 tabletas" when the app knows the full box (packageSize)
  if (m.tamanoCaja !== undefined)
    return `Quedan ${numero(m.cantidad)} de ${cantidad(m.tamanoCaja, m.unidad)}`;
  return `Quedan ${cantidad(m.cantidad, m.unidad)}`;
}

/** "Alcanza 10 días · hasta el 14 dic", "Alcanza solo para hoy", "Ya no alcanza ni una toma". */
export function alcanceTexto(m: Pick<FarmaciaMed, 'alcanzaDias' | 'alcanzaHasta'>): string {
  if (m.alcanzaDias === undefined) return '';
  if (m.alcanzaDias === 0) return 'Ya no alcanza ni una toma';
  if (m.alcanzaDias === 1) return 'Alcanza solo para hoy';
  return `Alcanza ${m.alcanzaDias} días${m.alcanzaHasta ? ` · hasta el ${fechaCorta(m.alcanzaHasta)}` : ''}`;
}

/** "cada mes · la próxima el 12 dic"; empty when it is every day. */
export function repeticionTexto(
  m: Pick<FarmaciaMed, 'repeticion' | 'proxima' | 'tocaHoy'>,
  hoy: string,
): string {
  if (!m.repeticion) return '';
  if (m.tocaHoy) return `${m.repeticion} · toca hoy`;
  return m.proxima ? `${m.repeticion} · la próxima ${cuandoTexto(m.proxima, hoy)}` : m.repeticion;
}

export function resumenTomas(tomas: readonly FarmaciaToma[]) {
  const conHora = tomas.filter((t) => t.hora);
  return {
    hechas: conHora.filter((t) => t.estado === 'hecha').length,
    total: conHora.length,
    atrasadas: tomas.filter((t) => t.estado === 'atrasada').length,
  };
}

/** "Hecha a las 07:04 · Daniel", "Sin marcar · era a las 14:00", "Pendiente". */
export function estadoTomaTexto(t: FarmaciaToma): string {
  if (t.estado === 'hecha')
    return `Hecha${t.tomadaA ? ` a las ${t.tomadaA}` : ''}${t.quien ? ` · ${t.quien}` : ''}`;
  if (t.estado === 'atrasada') return `Sin marcar${t.hora ? ` · era a las ${t.hora}` : ''}`;
  return 'Pendiente';
}

export const MOTIVO_TEXTO: Record<FarmaciaCompra['motivo'], string> = {
  seAcaba: 'Se acaba',
  caduca: 'Caduca',
  caducado: 'Caducó',
  aMano: 'A mano',
};

/** What still has to go up to the HQ list. */
export const porSubir = (s: Pick<FarmaciaStatus, 'compras'>): FarmaciaCompra[] =>
  s.compras.filter((c) => !c.comprado && !c.enLista);

/** The button's text and whether it can be pressed. */
export function botonSubir(
  s: Pick<FarmaciaStatus, 'compras' | 'lista' | 'estado'>,
  subiendo: boolean,
) {
  if (subiendo) return { texto: 'Subiendo…', puede: false };
  if (!s.lista)
    return {
      texto: 'Subir a la Lista del HQ',
      puede: false,
      motivo: 'La Lista del HQ no está en esta oficina.',
    };
  const n = porSubir(s).length;
  if (s.estado !== 'ok' || n === 0) return { texto: 'Todo está en la Lista del HQ', puede: false };
  return { texto: `Subir a la Lista del HQ (${n})`, puede: true };
}

/** "leído hace 2 min"; empty without a read. */
export function leidaTexto(iso: string | undefined, ahora: number): string {
  if (!iso) return '';
  const min = Math.max(0, Math.round((ahora - Date.parse(iso)) / 60_000));
  if (min < 1) return 'leído hace un momento';
  if (min < 60) return `leído hace ${min} min`;
  return `leído hace ${Math.round(min / 60)} h`;
}

/** Where the data comes from, said plainly. */
export function fuenteTexto(s: Pick<FarmaciaStatus, 'fuente'>): string {
  return s.fuente === 'emulador'
    ? 'Emulador de Firestore'
    : s.fuente === 'sembrada'
      ? 'Datos de ejemplo'
      : '';
}
