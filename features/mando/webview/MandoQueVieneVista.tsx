import type { ClientMessage, MandoQueViene, MandoRenglon } from '../../../core/src/messages.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { officeToken } from '../../../webview-ui/src/officeToken.js';
import { HoraDigital } from './HoraDigital.js';
import { textoFecha } from './mandoTexto.js';
import { colorDeOrigen, gruposQueViene, textoHora } from './queVieneTexto.js';

type Send = (msg: ClientMessage) => void;

const horaDe = (iso: string): string => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** A square of a source's color (the same color its pills have on the wall board). */
function Punto({ color, hueco }: { color: string; hueco?: boolean }) {
  return (
    <span
      aria-hidden
      className="inline-block w-8 h-8 shrink-0 border-2"
      style={{ borderColor: color, background: hueco ? 'transparent' : color }}
    />
  );
}

function Renglon({
  r,
  qv,
  conDia,
  revelados,
}: {
  r: MandoRenglon;
  qv: MandoQueViene;
  conDia: boolean;
  revelados?: Readonly<Record<string, string>>;
}) {
  const origen = qv.origenes[r.origen];
  // The lock open for this page: the discreet row's full text, as the server sent it only to it
  const revelado = r.discreto ? revelados?.[r.clave] : undefined;
  const color = colorDeOrigen(qv.origenes, r.origen);
  return (
    <li
      className="flex items-center gap-6 py-3 px-4 border-l-4 bg-bg"
      style={{ borderLeftColor: color }}
    >
      <span className="w-144 shrink-0 flex flex-col leading-tight whitespace-nowrap">
        {conDia ? (
          <span className="text-xs text-text-muted">{textoFecha(r.dia, qv.hoy)}</span>
        ) : null}
        {origen?.tipo === 'mando' && r.hora ? (
          <HoraDigital hora={r.hora} />
        ) : (
          <span
            className={`font-mono ${r.hora ? 'text-accent-bright' : 'text-text-muted text-xs'}`}
          >
            {textoHora(r)}
          </span>
        )}
      </span>
      <span
        className={`flex-1 min-w-0 truncate ${r.discreto && !revelado ? 'text-text-muted' : 'text-text'}`}
        title={r.discreto ? revelado : r.titulo}
      >
        {revelado ?? r.titulo}
      </span>
      <span className="flex items-center gap-3 shrink-0 text-xs text-text-muted max-w-128 truncate">
        <Punto color={color} hueco={r.discreto} />
        {origen?.nombre ?? ''}
      </span>
    </li>
  );
}

/** Why it can't read Google, and what to do. */
function Estado({ qv, send }: { qv: MandoQueViene; send: Send }) {
  const token = officeToken();
  const textos: Record<string, { titulo: string; texto: string; conectar?: boolean }> = {
    cargando: { titulo: 'Leyendo…', texto: 'Un momento: estoy trayendo calendarios y listas.' },
    sinLlaves: {
      titulo: 'Google no está configurado',
      texto:
        'Faltan las llaves de Google de la oficina (google.json). Sin ellas solo se ve lo local.',
    },
    sinSesion: {
      titulo: 'Google no está conectado',
      texto:
        'Conecta Google (la misma sesión de la agenda y el jardín) para ver calendarios y listas.',
      conectar: true,
    },
    sinPermiso: {
      titulo: 'Falta un permiso de Google',
      texto: 'Vuelve a conectar Google y acepta los permisos de calendario y tareas.',
      conectar: true,
    },
    error: {
      titulo: 'No pude leer Google',
      texto: qv.detalle ?? 'Vuelve a intentarlo en un rato.',
    },
  };
  const t = textos[qv.estado] ?? textos.error;
  return (
    <div className="flex flex-col gap-4 border-2 border-dashed border-border p-8 items-start">
      <span className={qv.estado === 'error' ? 'text-warning' : 'text-text'}>{t.titulo}</span>
      <p className="text-text-muted m-0">{t.texto}</p>
      {t.conectar && token ? (
        <a
          href={`/api/google/login?token=${encodeURIComponent(token)}`}
          target="_blank"
          rel="noreferrer"
          className="self-start"
        >
          <Button size="sm" variant="accent" type="button">
            Conectar Google
          </Button>
        </a>
      ) : null}
      {qv.estado === 'error' ? (
        <Button size="sm" onClick={() => send({ type: 'refreshMandoQueViene' })}>
          Reintentar
        </Button>
      ) : null}
    </div>
  );
}

/** How to name the calendars and lists it reads (only in the local mando.json, never in the code). */
function ComoConfigurar() {
  return (
    <div className="flex flex-col gap-4 border-2 border-dashed border-border p-8">
      <span className="text-text">Aún no hay calendarios ni listas que leer</span>
      <p className="text-text-muted m-0">
        Pon sus nombres, tal como se ven en Google, en <code>~/.pixel-agents/mando.json</code>{' '}
        dentro de <code>ajustes</code>. Por ahora solo se ven las tareas con fecha de la Lista.
      </p>
      <pre className="m-0 p-4 bg-bg text-xs text-text-muted overflow-x-auto">
        {`"ajustes": {
  "calendarios": ["Mi calendario", "Casa"],
  "listas": ["Mis tareas"],
  "diasQueViene": 14
}`}
      </pre>
    </div>
  );
}

/** The "what's coming" tab of the HQ panel: one timeline, read only, of the next days. */
export function MandoQueVieneVista({
  qv,
  send,
  revelados,
}: {
  qv: MandoQueViene | undefined;
  send: Send;
  /** Only with the HQ lock open: the discreet rows' full texts, by key. */
  revelados?: Readonly<Record<string, string>>;
}) {
  if (!qv) return <p className="text-text-muted m-0">Leyendo…</p>;
  const grupos = gruposQueViene(qv.renglones, qv.hoy);
  const faltan = qv.origenes.filter((o) => o.falta);
  const leidas = qv.origenes.filter((o) => o.tipo !== 'frasco');

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-6 text-xs text-text-muted">
        {qv.simulado ? (
          <span className="border-2 border-warning text-warning px-4 uppercase">Simulado</span>
        ) : null}
        <span className="flex-1">
          {`${qv.renglones.length} en los próximos ${qv.dias} días`}
          {qv.leida ? ` · leído a las ${horaDe(qv.leida)}` : ''}
        </span>
        <Button size="sm" variant="ghost" onClick={() => send({ type: 'refreshMandoQueViene' })}>
          Actualizar
        </Button>
      </div>

      <div
        className="flex flex-wrap gap-x-10 gap-y-2 text-xs text-text-muted"
        aria-label="De dónde viene"
      >
        {leidas.map((o) => {
          const i = qv.origenes.indexOf(o);
          return (
            <span
              key={`${o.tipo}:${o.nombre}`}
              className={`flex items-center gap-3 ${o.falta ? 'text-warning' : ''}`}
            >
              <Punto color={colorDeOrigen(qv.origenes, i)} hueco={o.falta} />
              {o.nombre}
              {o.falta ? ' (no lo encontré)' : ''}
            </span>
          );
        })}
      </div>

      {qv.estado !== 'ok' ? <Estado qv={qv} send={send} /> : null}
      {qv.estado === 'ok' && qv.sinAjustes ? <ComoConfigurar /> : null}
      {qv.estado === 'ok' && faltan.length ? (
        <p className="text-xs text-warning m-0">
          {faltan.length === 1 ? 'No encontré' : 'No encontré estos'} en Google:{' '}
          {faltan.map((o) => `«${o.nombre}»`).join(', ')}. Revisa que el nombre en mando.json sea
          igual.
          {qv.detalle ? ` ${qv.detalle}` : ''}
        </p>
      ) : null}

      {grupos.length === 0 && qv.estado === 'ok' ? (
        <p className="text-text-muted m-0 py-8 text-center">Nada en los próximos {qv.dias} días.</p>
      ) : null}
      {grupos.map((g) => (
        <div key={g.titulo} className="flex flex-col gap-2">
          <span
            className={`text-xs uppercase ${g.titulo === 'Hoy' ? 'text-accent-bright' : 'text-text-muted'}`}
          >
            {g.titulo} · {g.renglones.length}
          </span>
          <ul className="flex flex-col gap-2 list-none m-0 p-0">
            {g.renglones.map((r) => (
              <Renglon
                key={r.clave}
                r={r}
                qv={qv}
                conDia={g.titulo !== 'Hoy' && g.titulo !== 'Mañana'}
                revelados={revelados}
              />
            ))}
          </ul>
        </div>
      ))}
      <p className="text-xs text-text-muted m-0">
        Solo se lee: los avisos los da cada lugar. Lo del Frasco se ve solo como «Hay algo».
      </p>
    </div>
  );
}
