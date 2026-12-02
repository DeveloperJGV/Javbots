export const LOG_PREFIX = '[Frasco]';

/** ~/.pixel-agents/frasco.json: ideas, dates, important days, memories and notices (format in the README). */
export const FRASCO_DATA_FILE = 'frasco.json';
/** The copy of the file as it was before the last write. */
export const FRASCO_BACKUP_SUFFIX = '.bak';
/** ~/.pixel-agents/frasco/: the photos (fotos/). */
export const FRASCO_DIR = 'frasco';
export const FRASCO_PHOTOS_DIR = 'fotos';
export const FRASCO_FORMAT_VERSION = 1;

// ── The owner's settings ("ajustes"); these are the defaults ──
export const DEFAULT_CALENDARIO_CITAS = 'Nosotros';
export const DEFAULT_CALENDARIOS_FECHAS: readonly string[] = ['Nosotros', 'primary'];
/** First word of a date's title in the calendar, with its colon (the calendar's title rule). */
export const DEFAULT_PREFIJO_CITA = 'Salida:';
export const DEFAULT_HORA_AVISOS = '13:00';
export const DEFAULT_ZONA_HORARIA = 'America/Mexico_City';
export const DEFAULT_DIAS_ENTRE_CITAS = 14;
/** 0 Sunday … 6 Saturday (5 = Friday). */
export const DEFAULT_DIA_CITA = 5;
export const DEFAULT_DIAS_ANTES_FECHA: readonly number[] = [14, 3, 1];

/** How full the jar looks, by its current date ideas: this many or more is full, this many or more is half. */
export const FRASCO_LLENO_MIN = 6;
export const FRASCO_MEDIO_MIN = 2;

/** Notices kept in the file (the oldest go first). */
export const MAX_AVISOS = 60;
/** Idea readings kept in the file. */
export const MAX_PASADAS = 30;
export const MAX_TEXT = 300;
export const MAX_NOTE = 2000;
export const MAX_ID = 80;
export const MAX_DIAS_ENTRE_CITAS = 365;
export const MAX_DIAS_ANTES = 366;

/** A date planned in the next days (an event with the prefix, or an approved date) means it's not time to nag. */
export const CITA_LOOKAHEAD_DAYS = 7;
/** How far ahead the calendars are read for important days. */
export const FECHAS_LOOKAHEAD_DAYS = 400;
/** Words (folded: lower case, no accents) that make an event look like an important day. */
export const FECHA_PALABRAS: readonly string[] = [
  'aniversario',
  'cumpleanos',
  'cumple',
  'boda',
  'san valentin',
  'dia de las madres',
  'dia del padre',
  'graduacion',
];
/** Small weekly gestures, generic on purpose. */
export const DETALLITOS: readonly string[] = [
  'Deja una nota bonita donde la vaya a encontrar.',
  'Prepara su bebida favorita sin que la pida.',
  'Manda un mensaje a media tarde solo para decir que piensas en ella.',
  'Compra un postre chiquito de camino a casa.',
  'Arma una playlist corta con canciones de los dos.',
  'Encárgate hoy de una tarea de la casa que normalmente hace ella.',
  'Saca una foto vieja de los dos y cuéntale qué recuerdas de ese día.',
  'Lleva flores, aunque sean tres.',
];

/** The notices are worked out at most this often (the timer checks the hour, it never runs tighter than this). */
export const AVISOS_CHECK_MS = 60_000;
/** First look after the server starts (lets the Google session load). */
export const FRASCO_FIRST_SYNC_MS = 8_000;
/** Pages of 250 events read per calendar: a safety stop. */
export const MAX_EVENT_PAGES = 5;
/** How long a date's event lasts when it has a time. */
export const SALIDA_EVENT_MINUTES = 120;

export const CALENDAR_API = 'https://www.googleapis.com/calendar/v3';
/** Marks the events the office made (private extended property), so a retry never duplicates one. */
export const OWNER_MARK_KEY = 'javbotsFrasco';

export const PHOTO_ROUTE = '/api/frasco/fotos/:nombre';
export const PHOTO_UPLOAD_ROUTE = '/api/frasco/fotos';
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
/** Image types an upload may declare; the bytes decide what it really is. */
export const UPLOAD_CONTENT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/octet-stream',
];
