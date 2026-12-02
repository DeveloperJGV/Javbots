import { useState } from 'react';

import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { officeToken } from '../../../webview-ui/src/officeToken.js';
import { FOTO_TYPES, FOTO_UPLOAD_PATH, TEXTO_MAX } from './constants.js';
import { cardClass, inputClass, type TabProps } from './FrascoComun.js';
import {
  fechaCorta,
  fotoDeRespuesta,
  fotoHeaders,
  fotoUrl,
  nuevoId,
  problemaFoto,
} from './frascoText.js';

/** Sends a photo to the office; its stored name, or an error text. */
async function subirFoto(
  file: File,
  token: string | null,
): Promise<{ foto?: string; error?: string }> {
  const problema = problemaFoto(file);
  if (problema) return { error: problema };
  try {
    const res = await fetch(FOTO_UPLOAD_PATH, {
      method: 'POST',
      headers: fotoHeaders(file.type, token),
      body: file,
    });
    if (!res.ok)
      return {
        error:
          res.status === 401 || res.status === 403
            ? 'Abre la oficina con su enlace con token para subir fotos.'
            : `No se pudo subir la foto (${res.status}).`,
      };
    const foto = fotoDeRespuesta(await res.json().catch(() => null));
    return foto ? { foto } : { error: 'La oficina no regresó el nombre de la foto.' };
  } catch {
    return { error: 'No se pudo subir: sin conexión con la oficina.' };
  }
}

/** The memories on the cork board: a polaroid per date, with its photo (or a heart without one). */
export function FrascoCorcho({ status, send, ahora }: TabProps) {
  const token = officeToken();
  const [fecha, setFecha] = useState(status.hoy);
  const [pie, setPie] = useState('');
  const [citaId, setCitaId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [borrando, setBorrando] = useState<string | null>(null);
  const recuerdos = [...status.data.recuerdos].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const citas = status.data.citas.filter((c) => c.estado === 'hecha' || c.estado === 'calificada');

  const agregar = async () => {
    setError(null);
    setBusy(true);
    let foto: string | null = null;
    if (file) {
      const r = await subirFoto(file, token);
      if (r.error) {
        setError(r.error);
        setBusy(false);
        return;
      }
      foto = r.foto ?? null;
    }
    send({
      type: 'saveFrascoRecuerdo',
      recuerdo: {
        id: nuevoId('r'),
        citaId: citaId || null,
        fecha,
        pie: pie.trim(),
        foto,
        actualizado: ahora(),
      },
    });
    setPie('');
    setCitaId('');
    setFile(null);
    setBusy(false);
  };

  return (
    <div className="flex flex-col gap-8">
      {recuerdos.length === 0 && (
        <p className="text-text-muted">El corcho está vacío. Agrega el recuerdo de una cita.</p>
      )}
      <ul className="flex flex-wrap gap-8">
        {recuerdos.map((r) => (
          <li key={r.id} className={`${cardClass} w-[150px]`}>
            {r.foto ? (
              <img
                src={fotoUrl(r.foto, token)}
                alt={r.pie}
                loading="lazy"
                className="w-full h-[110px] object-cover block"
                style={{ imageRendering: 'auto' }}
              />
            ) : (
              <span className="w-full h-[110px] flex items-center justify-center text-3xl text-accent-bright">
                ♥
              </span>
            )}
            <span>{r.pie}</span>
            <span className="text-text-muted">{fechaCorta(r.fecha, status.hoy.slice(0, 4))}</span>
            {borrando === r.id ? (
              <span className="flex gap-4">
                <Button
                  size="sm"
                  variant="accent"
                  onClick={() => {
                    send({ type: 'deleteFrascoRecuerdo', id: r.id });
                    setBorrando(null);
                  }}
                >
                  Quitar
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setBorrando(null)}>
                  No
                </Button>
              </span>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => setBorrando(r.id)}>
                Quitar
              </Button>
            )}
          </li>
        ))}
      </ul>

      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && pie.trim() && fecha) void agregar();
        }}
      >
        <span className="flex flex-wrap gap-4">
          <input
            className={`flex-1 min-w-[160px] ${inputClass}`}
            placeholder="Pie de foto (ej. picnic)"
            maxLength={TEXTO_MAX}
            value={pie}
            onChange={(e) => setPie(e.target.value)}
          />
          <input
            type="date"
            className={inputClass}
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
          />
          {citas.length > 0 && (
            <select
              className={inputClass}
              value={citaId}
              onChange={(e) => setCitaId(e.target.value)}
            >
              <option value="">Sin cita</option>
              {citas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.titulo}
                </option>
              ))}
            </select>
          )}
        </span>
        <span className="flex flex-wrap items-center gap-4">
          <input
            type="file"
            accept={FOTO_TYPES.join(',')}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <Button
            size="sm"
            type="submit"
            variant={!busy && pie.trim() && fecha ? 'accent' : 'disabled'}
            disabled={busy || !pie.trim() || !fecha}
          >
            {busy ? 'Subiendo…' : 'Agregar al corcho'}
          </Button>
        </span>
        {error && <span className="text-status-error">{error}</span>}
      </form>
    </div>
  );
}
