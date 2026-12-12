/** El recordatorio de que Google sigue conectado al HQ: es una cuenta de días, en horario local. */

/** Lo que se guarda: solo fechas (ISO), nada de la cuenta. */
export interface RegistroAvisoGoogle {
  /** El inicio de sesión de Google del que sale la cuenta (su fecha); sin él, la fuente no la dice. */
  sesion?: string;
  /** Desde cuándo está conectado. */
  desde: string;
  /** Desde cuándo se cuentan los días: la conexión o el último «Sigue así». */
  cuentaDesde: string;
}

/** La fecha local de un instante, como AAAA-MM-DD. */
export function diaLocal(ms: number): string {
  const d = new Date(ms);
  const dd = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}`;
}

/** Días de calendario (locales) de `antes` a `despues`; un cambio de horario no los mueve. */
export function diasEntre(antes: number, despues: number): number {
  const dia = (ms: number) => {
    const d = new Date(ms);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
  };
  return dia(despues) - dia(antes);
}

/**
 * El registro que corresponde ahora. `sesion` es la fecha del inicio de sesión, si la fuente la dice: una distinta
 * empieza la cuenta de nuevo. Sin ella se cuenta desde la primera vez que se vio conectado, y desconectar la borra.
 */
export function registroAhora(
  previo: RegistroAvisoGoogle | undefined,
  conectado: boolean,
  sesion: string | undefined,
  ahora: number,
): RegistroAvisoGoogle | undefined {
  if (!conectado) return previo?.sesion ? previo : undefined;
  const valida = sesion && !Number.isNaN(Date.parse(sesion)) ? sesion : undefined;
  if (valida && previo?.sesion !== valida)
    return { sesion: valida, desde: valida, cuentaDesde: valida };
  if (previo) return previo;
  const hoy = new Date(ahora).toISOString();
  return { desde: hoy, cuentaDesde: hoy };
}

/** Si ya toca recordarlo. */
export function tocaAviso(r: RegistroAvisoGoogle, ahora: number, cadaDias: number): boolean {
  return diasEntre(Date.parse(r.cuentaDesde), ahora) >= cadaDias;
}
