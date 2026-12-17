/** The catalog of finished videos (features/estudio): what the page and the server both understand of it. */

export interface CatalogoVideo {
  id: string;
  seccion: string;
  grupo?: string;
  nombre: string;
  /** Seconds. */
  duracion?: number;
  ancho?: number;
  alto?: number;
  /** Bytes. */
  peso?: number;
  /** False when the video file is no longer in the folder. */
  existe: boolean;
  /** Whether there is a thumbnail to ask for. */
  miniatura: boolean;
}

export interface CatalogoRespuesta {
  estado: 'sinAjustes' | 'falta' | 'ok';
  hecho?: string;
  videos: CatalogoVideo[];
}

/** The sections in the order the catalog shows them; any other section goes after, in the order it came. */
export const CATALOGO_SECCIONES: readonly string[] = [
  'Aprobados',
  'Por revisar',
  'Cortinillas',
  'Publicados',
];

export interface GrupoCatalogo {
  seccion: string;
  videos: CatalogoVideo[];
}

/** Groups by section (known order first), keeping the order the videos came in inside each. */
export function agruparCatalogo(videos: readonly CatalogoVideo[]): GrupoCatalogo[] {
  const por = new Map<string, CatalogoVideo[]>();
  for (const v of videos) {
    const l = por.get(v.seccion);
    if (l) l.push(v);
    else por.set(v.seccion, [v]);
  }
  const orden = [
    ...CATALOGO_SECCIONES.filter((s) => por.has(s)),
    ...[...por.keys()].filter((s) => !CATALOGO_SECCIONES.includes(s)),
  ];
  return orden.map((seccion) => ({ seccion, videos: por.get(seccion) ?? [] }));
}

/** 668.2 → «11:08»; 3725 → «1:02:05»; nothing sensible → «». */
export function duracionTexto(seg: number | undefined): string {
  if (typeof seg !== 'number' || !Number.isFinite(seg) || seg < 0) return '';
  const t = Math.round(seg);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const dos = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${dos(m)}:${dos(s)}` : `${m}:${dos(s)}`;
}

/** The shape of the picture, for the frame (portrait, landscape or square); landscape when unknown. */
export function formaVideo(
  v: Pick<CatalogoVideo, 'ancho' | 'alto'>,
): 'vertical' | 'horizontal' | 'cuadrado' {
  if (!v.ancho || !v.alto) return 'horizontal';
  if (v.alto > v.ancho * 1.05) return 'vertical';
  if (v.ancho > v.alto * 1.05) return 'horizontal';
  return 'cuadrado';
}

/** 123456789 → «118 MB». */
export function pesoTexto(bytes: number | undefined): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
