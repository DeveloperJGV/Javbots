import { useState } from 'react';

import type { MessageTransport } from '../../../core/src/transport.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { Checkbox } from '../../../webview-ui/src/components/ui/Checkbox.js';
import { type MusicState, musicStore } from './musicStore.js';
import { PlayerFloorsSettings } from './PlayerFloorsSettings.js';
import { RuedaSettings } from './rueda/RuedaPanel.js';

/**
 * The optional second Spotify account: read-only (the office only sees what plays there, never sends it a command),
 * asked only while the main account is quiet or stuck.
 */
function GuestAccount({
  status,
  transport,
}: {
  status: NonNullable<MusicState['status']>;
  transport: MessageTransport;
}) {
  const label = status.spotifyGuestLabel ?? 'invitada';
  return (
    <div className="flex flex-col gap-6 pt-6 border-t-2 border-border" data-testid="music-guest">
      {status.spotifyGuestConnected ? (
        <>
          <span>
            Otra cuenta conectada (<b className="text-text">{label}</b>), solo para ver lo que
            suena: si tu cuenta está en pausa o Spotify se queda trabado, la oficina sigue a la que
            sí avanza. Los botones siguen mandando solo a tu cuenta.
          </span>
          {status.token && (
            <Button
              variant="default"
              size="sm"
              onClick={() => transport.send({ type: 'disconnectSpotify', account: 'guest' })}
            >
              Desconectar la cuenta {label}
            </Button>
          )}
        </>
      ) : (
        <>
          <span>
            ¿En la casa suena otra cuenta de Spotify? Conéctala para que la oficina también la siga
            (solo lee lo que suena; no le manda nada).
          </span>
          {status.token && (
            <a
              className="self-start text-accent-bright underline text-xs"
              href={`/api/music/spotify/login?account=guest&token=${encodeURIComponent(status.token)}`}
              target="_blank"
              rel="noreferrer"
            >
              Conectar otra cuenta
            </a>
          )}
        </>
      )}
    </div>
  );
}

/** Settings → Música: show/hide, and install the Spicetify extension into Spotify. */
export function MusicSettings({
  music,
  transport,
}: {
  music: MusicState;
  transport: MessageTransport;
}) {
  const [installing, setInstalling] = useState(false);
  const [copied, setCopied] = useState(false);
  const status = music.status;
  if (!status) return null;

  return (
    <div className="border-t-2 border-border mt-4 pt-4">
      <Checkbox
        label="Mostrar música de Spotify"
        checked={status.enabled}
        onChange={() => transport.send({ type: 'setMusicEnabled', enabled: !status.enabled })}
      />
      {status.enabled && (
        <Checkbox
          label="Globito con la letra en cada piso"
          checked={!music.lyricBubbleHidden}
          onChange={() => musicStore.toggleLyricBubble()}
        />
      )}
      {status.token && <PlayerFloorsSettings token={status.token} />}
      <div className="px-10 pb-6 text-xs text-text-muted flex flex-col gap-6">
        <span>
          {!status.spicetifyFound
            ? 'No encontré Spicetify en esta computadora (lo necesita para leer Spotify).'
            : status.extensionInstalled
              ? 'La extensión de Javbots ya está en Spotify.'
              : 'Spicetify está instalado; falta la extensión de Javbots.'}
        </span>
        {status.token && status.spicetifyFound && (
          <div className="flex flex-col gap-6">
            <Button
              variant="default"
              size="sm"
              disabled={installing}
              onClick={() => {
                setInstalling(true);
                transport.send({ type: 'installMusicExtension' });
                setTimeout(() => setInstalling(false), 15_000);
              }}
            >
              {status.extensionInstalled
                ? 'Reinstalar la extensión'
                : 'Instalar la extensión en Spotify'}
            </Button>
            <span>Spotify se cierra y se vuelve a abrir solo al instalarla.</span>
          </div>
        )}
        {status.message && <span className="text-text">{status.message}</span>}
        {status.token && (
          <button
            className="self-start bg-transparent border-none p-0 text-accent-bright underline cursor-pointer text-xs"
            onClick={() => {
              void navigator.clipboard?.writeText(status.token ?? '').then(() => setCopied(true));
            }}
          >
            {copied ? 'Token copiado' : 'Copiar el token (para instalarla a mano)'}
          </button>
        )}
        <div className="flex flex-col gap-6 pt-6 border-t-2 border-border">
          {!status.spotifyConfigured ? (
            <span>
              Sin Spotify abierto en esta computadora, la oficina puede preguntarle a tu cuenta qué
              suena (en el celular, una bocina…): pon <code>spotifyClientId</code> en{' '}
              <code>music.json</code> (ver el README de la música).
            </span>
          ) : status.spotifyConnected ? (
            <>
              <span>
                Conectada a tu cuenta de Spotify: la oficina ve lo que suena aunque Spotify no esté
                abierto aquí
                {status.source === 'spotify'
                  ? ` (ahora mismo la canción viene de ahí${status.spotifyAccount ? `: cuenta ${status.spotifyAccount}` : ''}).`
                  : '.'}
              </span>
              {status.token && (
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => transport.send({ type: 'disconnectSpotify' })}
                >
                  Desconectar de Spotify
                </Button>
              )}
            </>
          ) : (
            <>
              <span>
                Sin Spotify abierto en esta computadora, la oficina puede preguntarle a tu cuenta
                qué suena (en el celular, una bocina…).
              </span>
              {status.token && (
                <a
                  className="self-start text-accent-bright underline text-xs"
                  href={`/api/music/spotify/login?token=${encodeURIComponent(status.token)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Conectar con Spotify
                </a>
              )}
            </>
          )}
        </div>
        {status.spotifyConfigured && <GuestAccount status={status} transport={transport} />}
        {status.reason && (
          <span className="text-text" data-testid="music-reason">
            Ahora: {status.reason}
          </span>
        )}
        <RuedaSettings />
      </div>
    </div>
  );
}
