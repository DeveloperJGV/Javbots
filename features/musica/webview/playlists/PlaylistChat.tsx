import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import type { PlaylistStatus, PlaylistTaste } from '../../../../core/src/messages.js';
import { Button } from '../../../../webview-ui/src/components/ui/Button.js';
import {
  PLAYLIST_CHAT_EXAMPLE,
  PLAYLIST_CHAT_EXAMPLE_MORE,
  PLAYLIST_MINUTES,
  PLAYLIST_THINKING_DOT_MS,
  PLAYLIST_THINKING_LINE_MS,
  PLAYLIST_THINKING_LINES,
} from './constants.js';
import { CheckBox, inputClass, SectionTitle, ToggleButton } from './PlaylistBits.js';
import type { PlaylistSend } from './PlaylistBuilder.js';
import { playlistStore } from './playlistStore.js';
import { modelLabel, tasteLabel } from './playlistText.js';

/** A pixel vinyl that spins in steps (no easing) while Claude thinks; the label glows. */
const VINYL_CSS = `
@keyframes musica-vinilo-gira { to { transform: rotate(360deg) } }
@keyframes musica-vinilo-nota { 0% { transform: translate(0, 0); opacity: 0 } 20% { opacity: 1 } 100% { transform: translate(10px, -22px); opacity: 0 } }
.musica-vinilo { position: relative; width: 48px; height: 48px; flex: none; margin-right: 20px; }
.musica-vinilo > svg.disco { animation: musica-vinilo-gira 1.6s steps(8) infinite; image-rendering: pixelated; }
.musica-vinilo > svg.nota { position: absolute; right: -6px; top: 6px; color: var(--color-accent-bright);
  animation: musica-vinilo-nota 1.8s steps(6) infinite; }
.musica-vinilo > svg.nota + svg.nota { right: -14px; top: 14px; animation-delay: 0.9s; }
`;

function NoteIcon() {
  return (
    <svg
      className="nota"
      width="10"
      height="14"
      viewBox="0 0 5 7"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path d="M2 0h3v1H3v4H2zM0 4h2v2H0zM4 1h1v1H4z" fill="currentColor" />
    </svg>
  );
}

/** 16×16 vinyl drawn in pixels: disc, two grooves, a label with a notch (so the turn shows) and the hole. */
function Vinyl() {
  return (
    <span className="musica-vinilo" aria-hidden="true">
      <svg className="disco" width="48" height="48" viewBox="0 0 16 16" shapeRendering="crispEdges">
        <path
          d="M5 0h6v1h2v1h1v2h1v1h1v6h-1v1h-1v2h-1v1h-2v1H5v-1H3v-1H2v-2H1v-1H0V5h1V4h1V2h1V1h2z"
          fill="var(--color-text-muted)"
        />
        <path
          d="M5 1h6v1h2v2h1v1h1v6h-1v1h-1v2h-2v1H5v-1H3v-2H2v-1H1V5h1V4h1V2h2z"
          fill="var(--color-btn-bg)"
        />
        <path d="M5 3h4v1H5zM3 5h1v3H3zM12 9h1v2h-1zM8 12h3v1H8z" fill="var(--color-border)" />
        <path d="M6 6h4v4H6z" fill="var(--color-accent)" />
        <path d="M6 6h2v1H6z" fill="var(--color-accent-bright)" />
        <path d="M7 7h2v2H7z" fill="var(--color-bg)" />
      </svg>
      <NoteIcon />
      <NoteIcon />
    </span>
  );
}

/** While Claude answers: the vinyl, a line that changes and dots that count. */
function Thinking({ onStop }: { onStop: () => void }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), PLAYLIST_THINKING_DOT_MS);
    return () => window.clearInterval(id);
  }, []);
  const perLine = Math.max(1, Math.round(PLAYLIST_THINKING_LINE_MS / PLAYLIST_THINKING_DOT_MS));
  const line = PLAYLIST_THINKING_LINES[Math.floor(tick / perLine) % PLAYLIST_THINKING_LINES.length];
  return (
    <div className="flex items-center gap-8 border-2 border-accent bg-bg-dark p-6" role="status">
      <style>{VINYL_CSS}</style>
      <Vinyl />
      <span className="flex-1 text-accent-bright">
        {line}
        <span aria-hidden="true">{'.'.repeat((tick % 3) + 1)}</span>
      </span>
      <Button size="sm" variant="ghost" onClick={onStop}>
        Detener
      </Button>
    </div>
  );
}

function Tastes({
  tastes,
  busy,
  send,
}: {
  tastes: PlaylistTaste[];
  busy: boolean;
  send: PlaylistSend;
}) {
  if (tastes.length === 0) return null;
  return (
    <details className="flex flex-col gap-4">
      <summary className="cursor-pointer text-text-muted">
        Lo que sé de tus gustos ({tastes.length})
      </summary>
      <ul className="flex flex-wrap gap-4 pt-4" aria-label="Tus gustos">
        {tastes.map((t) => (
          <li
            key={t.id}
            className={`flex items-center gap-2 border-2 px-4 ${t.kind === 'more' ? 'border-accent' : 'border-border'}`}
          >
            <span className={t.kind === 'more' ? 'text-accent-bright' : 'text-text-muted'}>
              {t.kind === 'more' ? '+' : '−'}
            </span>
            <span>{tasteLabel(t)}</span>
            <button
              type="button"
              disabled={busy}
              className="px-2 text-text-muted hover:text-text cursor-pointer"
              aria-label={`Olvidar ${tasteLabel(t)}`}
              title="Olvidar"
              onClick={() => send({ action: 'forgetTaste', id: t.id })}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * "Platica la lista": the owner writes, Claude (or the rules, when Claude Code isn't there) answers and builds or
 * adjusts the list. The conversation stays while that list is being made.
 */
export function PlaylistChat({ status, send }: { status: PlaylistStatus; send: PlaylistSend }) {
  const draft = useSyncExternalStore(playlistStore.subscribe, playlistStore.get).draft;
  const chat = status.chat;
  const turns = chat?.turns ?? [];
  const busy = !!status.busy;
  const thinking = status.busy === 'thinking';
  const claude = chat?.engine === 'claude';
  const textMax = chat?.textMax ?? 500;
  const started = turns.length > 0 || !!status.preview;
  const text = draft.text.slice(0, textMax);
  const ready = text.trim() !== '' && !busy;
  const log = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turns.length, thinking]);

  const go = () => {
    if (!ready) return;
    send({
      action: 'chat',
      text: text.trim(),
      minutes: draft.minutes,
      avoidRecent: draft.avoidRecent,
    });
    playlistStore.setDraft({ text: '' });
  };

  return (
    <section className="flex flex-col gap-6 border-2 border-accent bg-bg-dark p-8">
      <span className="flex flex-wrap items-center justify-between gap-4">
        <SectionTitle>{started ? 'Platícale a la lista' : 'Dime qué quieres'}</SectionTitle>
        {claude ? (
          <span className="flex items-center gap-4 text-xs text-text-muted">
            Contesta Claude
            {(chat?.models ?? []).map((m) => (
              <ToggleButton
                key={m}
                on={chat?.model === m}
                disabled={busy}
                onClick={() => send({ action: 'setChatModel', model: m })}
              >
                {modelLabel(m)}
              </ToggleButton>
            ))}
          </span>
        ) : (
          <span className="text-xs text-text-muted">Con reglas (Claude Code no está)</span>
        )}
      </span>

      {chat?.fallback && (
        <p className="text-xs text-status-permission" role="status">
          Se usaron las reglas: {chat.fallback}.
        </p>
      )}

      {turns.length > 0 && (
        <ol
          ref={log}
          aria-label="La plática"
          className="flex flex-col gap-4 max-h-[30vh] overflow-y-auto border-2 border-border bg-bg p-6"
        >
          {turns.map((t, i) => (
            <li
              key={i}
              className={
                t.from === 'me'
                  ? 'self-end max-w-[85%] border-2 border-accent bg-active-bg px-6 py-2 whitespace-pre-wrap'
                  : t.from === 'claude'
                    ? 'self-start max-w-[85%] border-2 border-border bg-bg-dark px-6 py-2 whitespace-pre-wrap'
                    : 'self-center max-w-[90%] text-xs text-text-muted text-center'
              }
            >
              {t.from === 'claude' && (
                <span className="block text-xs text-accent-bright">Claude</span>
              )}
              {t.text}
            </li>
          ))}
        </ol>
      )}

      {thinking && <Thinking onStop={() => send({ action: 'stopChat' })} />}

      <textarea
        value={text}
        rows={started ? 2 : 3}
        maxLength={textMax}
        aria-label={started ? 'Qué le cambio' : 'Qué quieres escuchar'}
        placeholder={started ? PLAYLIST_CHAT_EXAMPLE_MORE : PLAYLIST_CHAT_EXAMPLE}
        disabled={busy}
        onChange={(e) => playlistStore.setDraft({ text: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            go();
          }
        }}
        className={`w-full resize-y ${inputClass}`}
      />
      <span className="flex flex-wrap items-center gap-4">
        {!started &&
          PLAYLIST_MINUTES.map((m) => (
            <ToggleButton
              key={m.minutes}
              on={draft.minutes === m.minutes}
              disabled={busy}
              onClick={() => playlistStore.setDraft({ minutes: m.minutes })}
            >
              {m.label}
            </ToggleButton>
          ))}
        <Button size="md" variant={ready ? 'accent' : 'disabled'} disabled={!ready} onClick={go}>
          {started ? 'Mandar' : claude ? 'Platicar y armar' : 'Buscar y armar'}
        </Button>
        {turns.length > 0 && !status.preview && (
          <Button
            size="md"
            variant={busy ? 'disabled' : 'ghost'}
            disabled={busy}
            onClick={() => send({ action: 'cancel' })}
          >
            Empezar de nuevo
          </Button>
        )}
        <span className="ml-auto text-xs text-text-muted" aria-live="off">
          {text.length}/{textMax}
        </span>
      </span>
      {!started && (
        <>
          <span className="text-xs text-text-muted">
            {claude
              ? 'Escribe como le hablarías a alguien: géneros, ánimo, para qué es, qué no quieres. Luego le puedes pedir cambios.'
              : 'Entiendo géneros, décadas o años, artistas, duración, «solo lo mío», «para descubrir» y «nada de…».'}{' '}
            Enter manda; Mayús + Enter es otra línea.
          </span>
          <CheckBox
            checked={draft.avoidRecent}
            disabled={busy}
            onChange={(v) => playlistStore.setDraft({ avoidRecent: v })}
          >
            Sin repetir lo de estos días
          </CheckBox>
        </>
      )}
      <Tastes tastes={status.tastes ?? []} busy={busy} send={send} />
    </section>
  );
}
