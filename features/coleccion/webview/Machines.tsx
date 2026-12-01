import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { isSoundEnabled } from '../../../webview-ui/src/notificationSound.js';
import { officeToken } from '../../../webview-ui/src/officeToken.js';
import { COUNT_MAX, MODEL_MAX, TITLE_MAX } from '../core/constants.js';
import { countOf, isoDay } from '../core/game.js';
import {
  groupRepeatedPieces,
  itemPieces,
  physicalPieces,
  shownPiece,
} from '../core/pieceGroups.js';
import { platformsByEra } from '../core/platforms.js';
import { CONDITIONS, type Game, KINDS, WORKS } from '../core/types.js';
import { ConfirmButton } from './ColeccionBits.js';
import { type ColeccionState, coleccionStore } from './coleccionStore.js';
import { addedText, moneyText, platformName, worthText } from './coleccionText.js';
import {
  DUCK_SCENE_MS,
  DUCK_SHOT_AT,
  KIND_LABEL,
  lookOf,
  MACHINE_COLORS,
  MACHINE_CONDITION_LABEL,
  MACHINE_FRAME_MS,
  MACHINE_SCALE,
  MACHINE_SHEET_SCALE,
  MODEL_HELP,
  WORKS_LABEL,
} from './constants.js';
import { coverUrl } from './coverPixels.js';
import { coverCaption } from './coverText.js';
import {
  bodyColorOf,
  duckSprite,
  MACHINE_FRAMES,
  type MachineArt,
  machineArtOf,
  machineSprite,
  type Sprite,
} from './machineArt.js';
import { AppFacts, ShelfRarity } from './Medals.js';

const reduced = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Draws a sprite on a canvas at its own size (CSS scales it, pixelated). */
function paintSprite(cv: HTMLCanvasElement | null, s: Sprite): void {
  if (!cv) return;
  cv.width = s.w;
  cv.height = s.h;
  const c = cv.getContext('2d');
  if (!c) return;
  c.clearRect(0, 0, s.w, s.h);
  for (let j = 0; j < s.h; j++)
    for (let i = 0; i < s.w; i++) {
      const k = s.cells[j * s.w + i];
      if (!k) continue;
      c.fillStyle = MACHINE_COLORS[k];
      c.fillRect(i, j, 1, 1);
    }
}

/**
 * The frame a machine shows: 0 when still; while `playing`, its loop. The light gun keeps still and flashes when its
 * duck passes (the little scene the shelf piece plays around it).
 */
function useMachineFrame(art: MachineArt, playing: boolean): number {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!playing || reduced()) {
      setFrame(0);
      return;
    }
    const start = Date.now();
    let tick = 0;
    const t = setInterval(
      () => {
        if (art === 'pistola') {
          const at = ((Date.now() - start) % DUCK_SCENE_MS) / DUCK_SCENE_MS;
          setFrame(at >= DUCK_SHOT_AT && at < DUCK_SHOT_AT + 0.08 ? 1 : 0);
          return;
        }
        setFrame(1 + (tick++ % MACHINE_FRAMES[art]));
      },
      MACHINE_FRAME_MS / (art === 'pistola' ? 2 : 1),
    );
    return () => clearInterval(t);
  }, [art, playing]);
  return frame;
}

/** A console or accessory drawn by code (scale: screen pixels per art pixel). */
export function MachineCanvas({
  game,
  scale,
  playing,
}: {
  game: Pick<Game, 'kind' | 'title' | 'platform'>;
  scale: number;
  playing: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const art = machineArtOf(game);
  const frame = useMachineFrame(art, playing);
  const body = bodyColorOf(game.title);
  const sprite = machineSprite(art, frame, body);
  useLayoutEffect(() => paintSprite(ref.current, sprite));
  return (
    <canvas
      ref={ref}
      className="col-mach-cv"
      style={{ width: sprite.w * scale, height: sprite.h * scale }}
      aria-hidden="true"
    />
  );
}

/** The light gun's scene: a duck flies past and, when the gun goes off, falls. */
function DuckScene() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [wing, setWing] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setWing((w) => w + 1), MACHINE_FRAME_MS * 1.5);
    return () => clearInterval(t);
  }, []);
  useLayoutEffect(() => paintSprite(ref.current, duckSprite(wing)), [wing]);
  return (
    <canvas
      ref={ref}
      className="col-duck"
      style={{ animationDuration: `${DUCK_SCENE_MS}ms` } as CSSProperties}
      aria-hidden="true"
    />
  );
}

/** One console or accessory standing on its shelf: alive under the cursor, opens its sheet on click. */
function MachinePiece({
  game,
  selected,
  onOpen,
  group,
}: {
  game: Game;
  selected: boolean;
  onOpen: (id: string) => void;
  /** Standing for a group of repeated accessories: its label and how many pieces (the newest is shown). */
  group?: { label: string; count: number };
}) {
  const [hover, setHover] = useState(false);
  const art = machineArtOf(game);
  const n = group ? group.count : countOf(game);
  const label = group
    ? `${group.label}: ${n} piezas`
    : `${game.title}${n > 1 ? ` (${n})` : ''}${game.wanted ? ', se busca' : ''}`;
  return (
    <button
      type="button"
      className={`col-mach ${game.wanted ? 'want' : ''} ${selected ? 'sel' : ''}`}
      data-id={game.id}
      title={label}
      aria-label={label}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => {
        setHover(true);
        coleccionStore.select(game.id);
      }}
      onBlur={() => setHover(false)}
      onClick={() => onOpen(game.id)}
    >
      <MachineCanvas game={game} scale={MACHINE_SCALE} playing={hover} />
      {hover && art === 'pistola' && !reduced() && <DuckScene />}
      {n > 1 && <span className="n">×{n}</span>}
      {game.wanted && <span className="w">SE BUSCA</span>}
      <ShelfRarity game={game} />
      {(game.works === 'falla' ||
        game.works === 'no-funciona' ||
        game.works === 'carcasa-rota') && (
        <span className="fix" title={WORKS_LABEL[game.works]}>
          !
        </span>
      )}
    </button>
  );
}

/** The consoles and accessories at the start of a shelf, with their plaque and a «+» for another. */
export function MachineStand({
  machines,
  platform,
  selectedId,
  onOpen,
}: {
  machines: readonly Game[];
  platform: string;
  selectedId?: string;
  onOpen: (id: string) => void;
}) {
  if (machines.length === 0) return null;
  return (
    <div className="col-run machines">
      <span className="plaque">Aparatos</span>
      {groupRepeatedPieces(machines).map((stop) => {
        const shown = shownPiece(stop);
        return (
          <MachinePiece
            key={shown.id}
            game={shown}
            selected={itemPieces(stop).some((m) => m.id === selectedId)}
            onOpen={onOpen}
            group={
              stop.kind === 'group'
                ? { label: stop.label, count: physicalPieces(stop.members) }
                : undefined
            }
          />
        );
      })}
      <button
        type="button"
        className="col-slot add mach"
        title="Agregar una consola, un control o un accesorio"
        aria-label="Agregar una consola, un control o un accesorio"
        onClick={() => coleccionStore.newMachine(platform === 'otra' ? '' : platform)}
      >
        +
      </button>
    </div>
  );
}

let audio: AudioContext | null = null;

/** A drum roll (noise hits speeding up, then a crash), only when the office's sound is on. */
function playDrumRoll(): void {
  if (!isSoundEnabled() || typeof AudioContext === 'undefined') return;
  audio ??= new AudioContext();
  const ctx = audio;
  void ctx.resume();
  const noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const hit = (at: number, length: number, volume: number, freq: number) => {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(at);
    src.stop(at + length);
  };
  let t = ctx.currentTime + 0.02;
  for (let i = 0; i < 16; i++) {
    hit(t, 0.08, 0.15 + i * 0.012, 1800);
    t += 0.09 - i * 0.003;
  }
  hit(t + 0.05, 1.1, 0.35, 6000);
}

/**
 * The pieces of a group, on top of the sheet of the one opened: each with its drawing, a click opens its own sheet
 * (edit and delete are per piece). The arrows go to the previous / next one.
 */
function GroupStrip({ game, group }: { game: Game; group: { label: string; members: Game[] } }) {
  const at = group.members.findIndex((m) => m.id === game.id);
  const go = (i: number) => {
    const m = group.members[i];
    if (m) coleccionStore.openItem(m.id);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))
        return;
      if (e.key === 'ArrowRight') go(at + 1);
      else if (e.key === 'ArrowLeft') go(at - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <div
      className="col-mach-group"
      aria-label={`${group.label}: ${physicalPieces(group.members)} piezas`}
    >
      <span className="hd">
        {group.label} ×{physicalPieces(group.members)}
      </span>
      {group.members.map((m, i) => (
        <button
          key={m.id}
          type="button"
          className={i === at ? 'col-mach-mini on' : 'col-mach-mini'}
          aria-pressed={i === at}
          title={m.title}
          onClick={() => go(i)}
        >
          <MachineCanvas game={m} scale={2} playing={false} />
          <span>{m.title}</span>
        </button>
      ))}
    </div>
  );
}

/** A console or accessory opened: its drawing, big and alive, and its sheet (with its group's pieces, if any). */
export function MachineSheet({
  game,
  onDelete,
  group,
}: {
  game: Game;
  onDelete: (id: string) => void;
  /** The group of repeated accessories it belongs to on its shelf (core/pieceGroups.ts). */
  group?: { label: string; members: Game[] };
}) {
  const art = machineArtOf(game);
  const [today] = useState(() => isoDay(Date.now()));
  const [roll, setRoll] = useState(false);
  useEffect(() => {
    if (!roll) return;
    const t = setTimeout(() => setRoll(false), 1600);
    return () => clearTimeout(t);
  }, [roll]);
  const c = game.collector;
  const n = countOf(game);
  const rows: [string, string][] = [
    ['Qué es', KIND_LABEL[game.kind || 'accesorio']],
    ['Consola', game.platform ? platformName(game.platform) : 'Sin consola'],
    ['Cuántos', String(n)],
    ['Cómo está', game.condition ? MACHINE_CONDITION_LABEL[game.condition] : ''],
    ['Funciona', game.works ? WORKS_LABEL[game.works] : ''],
    ['Modelo', game.model ?? ''],
    ['Edición', c?.edition ?? ''],
    ['Costó', c?.paid ? `${moneyText(c.paid, c.paidCurrency)}${n > 1 ? ' c/u' : ''}` : ''],
    ['Vale', c ? `${worthText(c)}${n > 1 && worthText(c) ? ' (c/u)' : ''}` : ''],
    ['De quién es', game.owner],
    ['Llegó', game.wanted ? '' : addedText(game, today)],
  ];
  const photo = game.coverArt;
  return (
    <div
      className="col-sheet col-mach-sheet"
      role="dialog"
      aria-label={game.title}
      style={{ '--cc': lookOf(game.platform).accent } as CSSProperties}
    >
      <h3>
        {game.wanted ? `Se busca: ${game.title}` : game.title}
        <button
          type="button"
          className="col-btn ghost col-sq x"
          aria-label="Cerrar"
          title="Cerrar (Esc)"
          onClick={() => coleccionStore.show({ kind: 'shelves' })}
        >
          ×
        </button>
      </h3>
      {group && <GroupStrip game={game} group={group} />}
      <div className="cols">
        <div className="pic">
          <div className={roll ? 'stage roll' : 'stage'}>
            <MachineCanvas game={game} scale={MACHINE_SHEET_SCALE} playing />
            {art === 'pistola' && !reduced() && <DuckScene />}
          </div>
          {art === 'bateria' && (
            <button
              type="button"
              className="col-btn"
              onClick={() => {
                setRoll(true);
                playDrumRoll();
              }}
            >
              ¡Redoble!
            </button>
          )}
          {photo && (
            <figure>
              <img src={coverUrl(game.id, photo.at, officeToken())} alt={`Foto de ${game.title}`} />
              <figcaption>
                {coverCaption(photo).replace('Portada', 'Foto')}
                {photo.license ? ` · ${photo.license}` : ''}
                {photo.author ? ` · ${photo.author}` : ''}
              </figcaption>
            </figure>
          )}
        </div>
        <div className="data">
          {rows
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div className="p" key={k}>
                <span>{k}</span>
                <span>{v}</span>
              </div>
            ))}
          <AppFacts c={c} isMachine />
          {game.notes && <p className="notes">{game.notes}</p>}
          {!c?.paid && !c?.worth && !c?.worthUsd && !game.wanted && (
            <p className="hint">Lo que costó y lo que vale se anotan en la app del celular.</p>
          )}
          <div className="col-foot">
            <button
              type="button"
              className="col-btn"
              onClick={() => coleccionStore.editMachine(game)}
            >
              Editar
            </button>
            <ConfirmButton
              label="Borrar"
              confirmLabel="¿Borrar? Sí"
              onConfirm={() => onDelete(game.id)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Add or edit a console or accessory by hand. The drawing next to the name follows what the name says. */
export function MachineForm({
  draft,
  state,
  onSave,
}: {
  draft: Game;
  state: ColeccionState;
  onSave: (draft: Game) => void;
}) {
  const nameRef = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Game>) => coleccionStore.updateDraft(patch);
  const pending = !!state.pending;
  useEffect(() => {
    nameRef.current?.focus();
  }, [state.focusName]);
  const submit = () => {
    if (!draft.title.trim()) {
      coleccionStore.setFormError('Falta el nombre.');
      nameRef.current?.focus();
      return;
    }
    onSave(draft);
  };
  const title = draft.id ? `Editar ${draft.title || 'aparato'}` : 'Agregar consola o accesorio';
  return (
    <div className="col-sheet" role="dialog" aria-label={title}>
      <h3>
        {title}
        {state.formError && <span className="col-err">{state.formError}</span>}
        <button
          type="button"
          className="col-btn ghost col-sq x"
          aria-label="Cerrar"
          title="Cerrar (Esc)"
          onClick={() => coleccionStore.leaveMachineForm()}
        >
          ×
        </button>
      </h3>
      <div className="col-q">
        <span className="k">Nombre</span>
        <input
          ref={nameRef}
          className="col-input grow"
          value={draft.title}
          maxLength={TITLE_MAX}
          placeholder="Pistola de luz, Guitarra blanca, Control edición especial…"
          aria-label="Nombre"
          onChange={(e) => set({ title: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
        />
        <span className="col-mach-preview" title="Así se va a ver en la repisa">
          <MachineCanvas game={draft} scale={2} playing={false} />
        </span>
      </div>
      <div className="col-q">
        <span className="k">Qué es</span>
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            className="col-chip"
            aria-pressed={draft.kind === k}
            onClick={() => set({ kind: k })}
          >
            {KIND_LABEL[k]}
          </button>
        ))}
        <span className="hint">Un control cuenta como accesorio.</span>
      </div>
      <div className="col-q">
        <span className="k">Consola</span>
        <div className="col-plats" role="group" aria-label="Consola">
          {platformsByEra().map(({ era, platforms }) => [
            <span key={`e:${era}`} className="era">
              {era}
            </span>,
            ...platforms.map((p) => (
              <button
                key={p.id}
                type="button"
                className="col-chip"
                aria-pressed={draft.platform === p.id}
                title={p.name}
                style={{ '--cc': lookOf(p.id).accent } as CSSProperties}
                onClick={() => set({ platform: draft.platform === p.id ? '' : p.id })}
              >
                <span className="sw" />
                {p.name}
              </button>
            )),
          ])}
        </div>
      </div>
      <div className="col-q">
        <span className="k">¿Lo tienes?</span>
        <button
          type="button"
          className="col-chip"
          aria-pressed={!draft.wanted}
          onClick={() => set({ wanted: false })}
        >
          Sí
        </button>
        <button
          type="button"
          className="col-chip"
          aria-pressed={draft.wanted}
          onClick={() => set({ wanted: true })}
        >
          No, se busca
        </button>
      </div>
      <div className="col-q">
        <span className="k">Cuántos</span>
        <input
          className="col-input"
          type="number"
          min={1}
          max={COUNT_MAX}
          style={{ width: 80 }}
          value={countOf(draft)}
          aria-label="Cuántos"
          onChange={(e) => {
            const v = Math.max(1, Math.min(COUNT_MAX, Math.round(Number(e.target.value) || 1)));
            set({ count: v > 1 ? v : undefined });
          }}
        />
      </div>
      {!draft.wanted && (
        <>
          <div className="col-q">
            <span className="k">Cómo está</span>
            {CONDITIONS.map((v) => (
              <button
                key={v}
                type="button"
                className="col-chip"
                aria-pressed={draft.condition === v}
                onClick={() => set({ condition: draft.condition === v ? '' : v })}
              >
                {MACHINE_CONDITION_LABEL[v]}
              </button>
            ))}
          </div>
          <div className="col-q">
            <span className="k">Funciona</span>
            {WORKS.map((v) => (
              <button
                key={v}
                type="button"
                className="col-chip"
                aria-pressed={draft.works === v}
                onClick={() => set({ works: draft.works === v ? undefined : v })}
              >
                {WORKS_LABEL[v]}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="col-q">
        <span className="k">Modelo</span>
        <div className="grow">
          <input
            className="col-input"
            value={draft.model ?? ''}
            maxLength={MODEL_MAX}
            placeholder="Opcional: como viene en su etiqueta"
            aria-label="Modelo"
            onChange={(e) => set({ model: e.target.value || undefined })}
          />
          <div className="hint">{MODEL_HELP}</div>
        </div>
      </div>
      <div className="col-q">
        <span className="k">De quién es</span>
        <input
          className="col-input grow"
          value={draft.owner}
          placeholder="Opcional"
          aria-label="De quién es"
          onChange={(e) => set({ owner: e.target.value })}
        />
      </div>
      <div className="col-q">
        <span className="k">Notas</span>
        <textarea
          className="col-input grow"
          value={draft.notes}
          aria-label="Notas"
          onChange={(e) => set({ notes: e.target.value })}
        />
      </div>
      <div className="col-foot">
        <button type="button" className="col-btn acc" disabled={pending} onClick={submit}>
          Guardar
        </button>
        <span className="hint">
          La edición, lo que costó y lo que vale se anotan en la app del celular.
        </span>
      </div>
    </div>
  );
}
