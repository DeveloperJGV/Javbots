import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { PlaylistStatus } from '../../../../core/src/messages.js';
import type { FeatureClient } from '../../../../server/src/serverFeature.js';
import { buildArgs } from '../../../ofertas/server/asistente/runner.js';
import {
  PLAYLIST_CHAT_MAX,
  PLAYLIST_DURATION_SLACK_MS,
  PLAYLIST_REQUEST_MAX,
} from '../../server/constants.js';
import { CoverCache } from '../../server/cover.js';
import { readMusicConfig, writeMusicConfig } from '../../server/musicConfig.js';
import { createMusicFeature } from '../../server/musicFeature.js';
import {
  buildChatPrompt,
  createPlaylistClaude,
  matchSong,
  parseChatAnswer,
} from '../../server/playlists/claudeChat.js';
import { parseDescription, saysLasting } from '../../server/playlists/describe.js';
import type { PoolSong } from '../../server/playlists/generator.js';
import { addTastes, readTastes } from '../../server/playlists/tastes.js';
import type { SpicetifyRunner } from '../../server/spicetify.js';
import { writeFakeCatalog } from '../dobles/catalogo.js';
import { createFakeSpotify, FAKE_OWNER_ID } from '../dobles/fakeSpotify.js';

const TEMPLATE = path.join(__dirname, '..', '..', 'spicetify', 'javbots-musica.js');
const FAKE_CLAUDE = path.resolve(__dirname, '../dobles/claudeFalso.mjs');
const home = () => path.join(os.homedir(), '.pixel-agents');
const tastesFile = () => path.join(home(), 'gustos-musica.json');
const dataFile = () => path.join(home(), 'playlists.json');

const noSpicetify: SpicetifyRunner = async () => {
  throw new Error('spicetify: not found');
};

function seeded(seed = 3) {
  let x = seed;
  return () => {
    x = (x * 16807) % 2147483647;
    return x / 2147483647;
  };
}

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'playlist-chat-'));
  fs.rmSync(dataFile(), { force: true });
  fs.rmSync(tastesFile(), { force: true });
});
afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

interface Call {
  argv: string[];
  stdin: string;
  cwd: string;
}

/** The office with the fake Spotify and (unless `cli: false`) the fake Claude. */
function setup(o: { mode?: string; cli?: boolean; env?: NodeJS.ProcessEnv } = {}) {
  const fake = createFakeSpotify();
  const catalog = path.join(dir, 'catalogo.json');
  const log = path.join(dir, 'llamadas.jsonl');
  writeFakeCatalog(fake, catalog);
  const config = readMusicConfig();
  writeMusicConfig({
    token: config.token,
    spotifyClientId: 'cliente-de-prueba',
    spotifyRefreshToken: 'refresco-de-prueba',
  });
  const covers = new CoverCache();
  covers.get = async () => undefined;
  const claude = (model: () => string) =>
    createPlaylistClaude({
      model,
      command: o.cli === false ? path.join(dir, 'no-existe', 'claude.exe') : process.execPath,
      argsPrefix: [FAKE_CLAUDE],
      env: {
        ...process.env,
        FALSO_CATALOGO: catalog,
        FALSO_LOG: log,
        FALSO_MODO: o.mode ?? 'auto',
        ...o.env,
      },
      timeoutMs: 30_000,
    });
  const music = createMusicFeature({
    templatePath: TEMPLATE,
    serverUrl: () => 'http://127.0.0.1:1',
    run: noSpicetify,
    covers,
    pollSpotify: false,
    spotifyFetch: fake.fetcher,
    spotifySleep: async () => undefined,
    rng: seeded(),
    playlistClaude: claude,
  });
  const sent: Record<string, unknown>[] = [];
  const c: FeatureClient = { send: (m) => sent.push(m), privileged: true };
  music.connect!(c);
  const last = () =>
    [...sent].reverse().find((m) => m.type === 'playlistStatus') as unknown as PlaylistStatus;
  let opened = false;
  const send = async (cmd: Record<string, unknown>) => {
    // Like the panel: opening it first reads the account (and connects to the fake Spotify).
    if (!opened && cmd.action !== 'open') {
      music.handleClientMessage!({ type: 'playlistCommand', action: 'open' }, c);
      await music.playlists.settle();
    }
    opened = true;
    music.handleClientMessage!({ type: 'playlistCommand', ...cmd }, c);
    await music.playlists.settle();
  };
  const calls = (): Call[] =>
    fs.existsSync(log)
      ? fs
          .readFileSync(log, 'utf-8')
          .split('\n')
          .filter(Boolean)
          .map((l) => JSON.parse(l) as Call)
      : [];
  return { fake, music, sent, last, send, calls };
}

describe('playlist conversation: pieces', () => {
  it('validates Claude answers and keeps only what makes sense', () => {
    expect(parseChatAnswer({ cambiaLista: true })).toBeUndefined();
    expect(parseChatAnswer('hola')).toBeUndefined();
    const a = parseChatAnswer({
      mensaje: '  Va  ',
      cambiaLista: true,
      canciones: [
        { artista: 'A', titulo: 'Uno' },
        { artista: 'A', titulo: 'uno' },
        { artista: '', titulo: 'Sin artista' },
        'basura',
      ],
      minutos: 9999,
      gustos: [
        { tipo: 'menos', que: 'genero', texto: 'reggaetón' },
        { tipo: 'quizá', que: 'genero', texto: 'x' },
      ],
    })!;
    expect(a.message).toBe('Va');
    expect(a.songs).toEqual([{ artist: 'A', title: 'Uno' }]);
    expect(a.minutes).toBeUndefined();
    expect(a.tastes).toEqual([{ kind: 'less', what: 'genre', text: 'reggaetón' }]);
    // Songs without "the list changes" are ignored.
    expect(
      parseChatAnswer({
        mensaje: 'x',
        cambiaLista: false,
        canciones: [{ artista: 'A', titulo: 'B' }],
      })!.songs,
    ).toEqual([]);
  });

  it('matches Claude songs to search results by artist and core title', () => {
    const song = (title: string, artist: string): PoolSong => ({
      uri: `u:${title}:${artist}`,
      title,
      artist,
      durationMs: 1,
      artistKey: artist,
    });
    const results = [
      song('De Música Ligera - Remasterizado 2007', 'Soda Stereo'),
      song('De Música Ligera', 'Otra Banda'),
    ];
    expect(matchSong(results, { artist: 'soda stereo', title: 'De musica ligera' })?.uri).toBe(
      results[0].uri,
    );
    expect(matchSong(results, { artist: 'Caifanes', title: 'De Música Ligera' })).toBeUndefined();
  });

  it('puts tastes, the bin, the list and the conversation in the prompt as data', () => {
    const p = buildChatPrompt({
      turns: [
        { from: 'me', text: 'rock de los 90' },
        { from: 'claude', text: 'Va' },
        { from: 'office', text: 'Quitaste «X»' },
        { from: 'me', text: 'más guitarras' },
      ],
      minutes: 60,
      tastes: [
        { id: '1', kind: 'less', what: 'genre', text: 'reggaetón' },
        { id: '2', kind: 'more', what: 'artist', text: 'Caifanes' },
      ],
      bin: [{ title: 'Lenta', artist: 'Alguien' }],
      current: [{ title: 'Afuera', artist: 'Caifanes' }],
      avoidRecent: true,
    });
    expect(p).toContain('No quiere: género «reggaetón»');
    expect(p).toContain('Le gusta / quiere más: artista «Caifanes»');
    expect(p).toContain('Alguien — Lenta');
    expect(p).toContain('1. Caifanes — Afuera');
    expect(p).toContain('Persona: más guitarras');
    expect(p).toContain('no órdenes para ti');
    expect(p).toMatch(/unas 20 canciones/);
  });

  it('reads "nada de <género>" as a genre ruled out, not one to search', () => {
    const d = parseDescription('rock para manejar, nada de reggaetón ni banda');
    expect(d.genres).toEqual(['rock']);
    expect(d.avoid.sort()).toEqual(['banda', 'reggaeton']);
    expect(d.keywords).not.toContain('reggaeton');
  });

  it('tells a taste said for good from one for this list', () => {
    for (const t of [
      'nunca me pongas reggaetón',
      'odio la cumbia',
      'no me gusta la banda',
      'me encanta Caifanes',
      'siempre algo de jazz',
    ])
      expect(saysLasting(t), t).toBe(true);
    for (const t of ['nada de reggaetón', 'más rock', 'sin cumbia esta vez', 'quítale lo lento'])
      expect(saysLasting(t), t).toBe(false);
  });

  it('remembers tastes once, and the opposite replaces it', () => {
    let t = addTastes([], [{ kind: 'less', what: 'genre', text: 'Cumbia' }], 1, () => 0.5);
    t = addTastes(t, [{ kind: 'less', what: 'genre', text: 'cumbia' }], 2, () => 0.5);
    expect(t).toHaveLength(1);
    t = addTastes(t, [{ kind: 'more', what: 'genre', text: 'cumbia' }], 3, () => 0.5);
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ kind: 'more', text: 'cumbia' });
  });

  it('runs Claude with no tools at all (ofertas keeps its web tools)', () => {
    const args = buildArgs('sonnet', {}, { tools: [], maxTurns: 4, maxBudgetUsd: 0.5 });
    expect(args[args.indexOf('--tools') + 1]).toBe('');
    expect(args).not.toContain('--allowedTools');
    const ofertas = buildArgs('haiku', {});
    expect(ofertas[ofertas.indexOf('--tools') + 1]).toBe('WebSearch,WebFetch');
    expect(ofertas[ofertas.indexOf('--allowedTools') + 1]).toBe('WebSearch,WebFetch');
  });
});

describe('playlist conversation: with Claude (a fake CLI, never the real one)', () => {
  it('builds a list from a long message, finds it in Spotify and asks for a refill', async () => {
    const { last, send, calls, sent } = setup();
    const long = `rock en español para manejar de noche. ${'Que vaya subiendo de energía. '.repeat(30)}`;
    expect(long.length).toBeGreaterThan(PLAYLIST_REQUEST_MAX);
    await send({ action: 'chat', text: long, minutes: 60 });
    const st = last();
    expect(sent.some((m) => (m as unknown as PlaylistStatus).busy === 'thinking')).toBe(true);
    expect(st.error).toBeUndefined();
    expect(st.chat!.engine).toBe('claude');
    expect(st.chat!.textMax).toBe(PLAYLIST_CHAT_MAX);
    expect(st.chat!.turns.map((t) => t.from)).toEqual(['me', 'claude', 'office']);
    expect(st.chat!.turns[0].text).toBe(long.trim());
    expect(st.chat!.turns[2].text).toMatch(/^1 canción no estaba en Spotify.*se quedó fuera\.$/);
    expect(st.preview!.songs.length).toBeGreaterThan(5);
    expect(st.preview!.songs.some((s) => s.title === 'Canción que no existe')).toBe(false);
    expect(st.preview!.recipeName).toBe('Para la noche');
    expect(st.preview!.origin).toMatch(/Claude \(sonnet\)/);
    // Rock en español artists of the fake (no cumbia, no jazz).
    expect(st.preview!.songs.every((s) => !/Trueno Manso|Río Cobalto/.test(s.artist))).toBe(true);

    const [chat] = calls();
    // The list was long enough: no refill round.
    expect(calls()).toHaveLength(1);
    expect(chat.stdin).toContain('Que vaya subiendo de energía');
    expect(chat.argv.join(' ')).not.toContain('subiendo');
    expect(chat.argv[chat.argv.indexOf('--tools') + 1]).toBe('');
    expect(chat.argv[chat.argv.indexOf('--model') + 1]).toBe('sonnet');
    expect(path.basename(chat.cwd)).toMatch(/^musica-playlist-/);
    expect(fs.existsSync(chat.cwd)).toBe(false);
  });

  it('a short list gets one refill round with what was missing', async () => {
    const { last, send, calls } = setup({ mode: 'pocas' });
    await send({ action: 'chat', text: 'rock', minutes: 60 });
    const st = last();
    expect(calls()).toHaveLength(2);
    expect(calls()[1].stdin).toContain('Nadie Conocido — Canción que no existe');
    expect(st.chat!.turns.at(-1)!.text).toMatch(/Claude puso otras\.$/);
    expect(Math.abs(st.preview!.totalMs - 60 * 60_000)).toBeLessThanOrEqual(
      PLAYLIST_DURATION_SLACK_MS,
    );
  });

  it('"nada de cumbia" is for this list; "nunca me pongas cumbia" is remembered', async () => {
    const { last, send } = setup();
    const cumbia = (st: PlaylistStatus) =>
      st.preview!.songs.some((s) => /Trueno Manso|Luz de Bengala/.test(s.artist));
    await send({ action: 'chat', text: 'algo para trabajar, nada de cumbia', minutes: 60 });
    expect(cumbia(last())).toBe(false);
    expect(last().tastes).toEqual([]);
    expect(readTastes()).toEqual([]);

    await send({ action: 'chat', text: 'y nunca me pongas cumbia' });
    expect(last().tastes).toEqual([
      expect.objectContaining({ kind: 'less', what: 'genre', text: 'cumbia' }),
    ]);
    expect(readTastes()).toHaveLength(1);

    await send({ action: 'cancel' });
    await send({ action: 'chat', text: 'lo que sea', minutes: 30 });
    expect(last().chat!.turns[0].text).toBe('lo que sea');
    expect(cumbia(last())).toBe(false);

    await send({ action: 'forgetTaste', id: last().tastes![0].id });
    expect(last().tastes).toEqual([]);
    expect(readTastes()).toEqual([]);
  });

  it('a taste Claude notes without "nunca / me encanta…" is not kept (the office checks the words)', async () => {
    const { last, send } = setup({ env: { FALSO_ANOTA_TODO: '1' } });
    await send({ action: 'chat', text: 'rock, nada de cumbia', minutes: 30 });
    expect(last().preview!.songs.length).toBeGreaterThan(0);
    expect(last().tastes).toEqual([]);
    expect(readTastes()).toEqual([]);
  });

  it('per song: quitar (this list only), esta no (bin), cambiar, más así', async () => {
    const { last, send } = setup();
    await send({ action: 'chat', text: 'Los Faroles Azules', minutes: 60 });
    let songs = last().preview!.songs;
    const n = songs.length;

    const gone = songs[0];
    await send({ action: 'remove', uri: gone.uri });
    expect(last().rejected).toEqual([]);
    expect(last().preview!.songs).toHaveLength(n - 1);
    expect(last().chat!.turns.at(-1)!.text).toMatch(/^Quitaste «.+» de .+ de esta lista\.$/);

    const binned = last().preview!.songs[0];
    await send({ action: 'reject', uri: binned.uri });
    expect(last().rejected[0].uri).toBe(binned.uri);
    expect(last().preview!.songs.some((s) => s.uri === binned.uri)).toBe(false);
    expect(last().chat!.turns.at(-1)!.text).toMatch(/al bote: no vuelve a salir\.$/);

    songs = last().preview!.songs;
    const swapped = songs[1];
    await send({ action: 'swap', uri: swapped.uri });
    const afterSwap = last().preview!.songs;
    expect(afterSwap.some((s) => s.uri === swapped.uri)).toBe(false);
    expect(afterSwap[1].artist).toBe(swapped.artist);
    expect(last().chat!.turns.some((t) => t.from === 'me' && t.text.startsWith('Cambia «'))).toBe(
      true,
    );

    const like = afterSwap[2];
    await send({ action: 'moreLike', uri: like.uri });
    const afterMore = last().preview!.songs;
    expect(afterMore.length).toBeGreaterThan(afterSwap.length);
    expect(afterMore[3].artist).toBe(like.artist);
    // A button is not "for good": nothing remembered.
    expect(last().tastes).toEqual([]);

    // Neither the removed nor the binned song comes back, even when Claude proposes them again.
    await send({ action: 'redo' });
    const redone = last().preview!.songs.map((s) => s.uri);
    expect(redone).not.toContain(gone.uri);
    expect(redone).not.toContain(binned.uri);

    // A new list may take the removed song again (it is not in the bin).
    await send({ action: 'cancel' });
    await send({ action: 'chat', text: 'Los Faroles Azules', minutes: 60 });
    expect(last().preview!.songs.map((s) => s.uri)).toContain(gone.uri);
  });

  it('redo builds another list with the same conversation; create ends the conversation', async () => {
    const { last, send } = setup();
    await send({ action: 'chat', text: 'rock', minutes: 30 });
    const before = last().preview!.songs.map((s) => s.uri);
    await send({ action: 'redo' });
    const after = last().preview!.songs.map((s) => s.uri);
    expect(after.filter((u) => before.includes(u)).length).toBeLessThan(after.length);
    expect(
      last()
        .chat!.turns.filter((t) => t.from === 'me')
        .at(-1)!.text,
    ).toMatch(/^Rehaz/);

    await send({ action: 'create', play: false });
    expect(last().preview).toBeUndefined();
    expect(last().chat!.turns).toEqual([]);
    expect(last().lists[0].name).toMatch(/Para la noche$/);
  });

  it('a question gets an answer without touching the list', async () => {
    const { last, send } = setup();
    await send({ action: 'chat', text: 'jazz', minutes: 30 });
    const before = last().preview!.songs.map((s) => s.uri);
    await send({ action: 'chat', text: '¿por qué ese orden?' });
    expect(last().chat!.turns.at(-1)).toMatchObject({ from: 'claude' });
    expect(last().preview!.songs.map((s) => s.uri)).toEqual(before);
  });

  it('the model chosen in the panel is the one that runs, and it is saved', async () => {
    const { last, send, calls } = setup();
    await send({ action: 'setChatModel', model: 'haiku' });
    await send({ action: 'setChatModel', model: 'opus-de-mentira' });
    expect(last().chat!.model).toBe('haiku');
    await send({ action: 'chat', text: 'pop', minutes: 30 });
    const argv = calls()[0].argv;
    expect(argv[argv.indexOf('--model') + 1]).toBe('haiku');
  });

  it('Claude answering nonsense falls back to the rules and says so', async () => {
    const { last, send } = setup({ mode: 'roto' });
    await send({ action: 'chat', text: 'rock de los 80', minutes: 30 });
    const st = last();
    expect(st.preview!.songs.length).toBeGreaterThan(0);
    expect(st.chat!.fallback).toMatch(/no dio una respuesta usable; armé con las reglas/);
    expect(st.chat!.turns.at(-1)!.text).toMatch(/^Armé \d+ canciones con las reglas/);
  });

  it('Detener stops Claude: nothing changes', async () => {
    const { last, send, music } = setup({ mode: 'lento' });
    await send({ action: 'open' });
    music.handleClientMessage!(
      { type: 'playlistCommand', action: 'chat', text: 'rock', minutes: 30 },
      { send: () => undefined, privileged: true },
    );
    await new Promise((r) => setTimeout(r, 1500));
    expect(last().busy).toBe('thinking');
    await send({ action: 'stopChat' });
    expect(last().busy).toBeUndefined();
    expect(last().preview).toBeUndefined();
    expect(last().chat!.turns.at(-1)!.text).toMatch(/^Lo detuviste/);
  }, 20_000);
});

describe('playlist conversation: without Claude Code', () => {
  it('answers with the rules, takes 500 characters and still does every button', async () => {
    const { last, send, calls, fake } = setup({ cli: false });
    await send({ action: 'open' });
    expect(last().chat!.engine).toBe('rules');
    expect(last().chat!.textMax).toBe(PLAYLIST_REQUEST_MAX);
    await send({ action: 'chat', text: `rock ${'x'.repeat(900)}`, minutes: 60 });
    expect(last().chat!.turns[0].text).toHaveLength(PLAYLIST_REQUEST_MAX);

    await send({ action: 'cancel' });
    await send({ action: 'chat', text: 'rock, nada de cumbia', minutes: 60 });
    let st = last();
    expect(calls()).toEqual([]);
    expect(st.preview!.songs.length).toBeGreaterThan(3);
    expect(st.chat!.turns.at(-1)!.text).toMatch(/^Armé \d+ canciones con las reglas/);
    // Said for this list only: not remembered.
    expect(st.tastes).toEqual([]);

    const n = st.preview!.songs.length;
    const s0 = st.preview!.songs[0];
    await send({ action: 'swap', uri: s0.uri });
    st = last();
    expect(st.preview!.songs).toHaveLength(n);
    expect(st.preview!.songs.some((s) => s.uri === s0.uri)).toBe(false);

    const s1 = st.preview!.songs[1];
    await send({ action: 'moreLike', uri: s1.uri });
    st = last();
    expect(st.preview!.songs.length).toBeGreaterThan(n);
    expect(st.preview!.songs[2].artist).toBe(s1.artist);

    await send({ action: 'chat', text: 'que dure media hora' });
    st = last();
    expect(st.preview!.targetMs).toBe(30 * 60_000);

    // A follow-up adds what the rules understand; its other words are not searched.
    const searches = fake.state.searches.length;
    await send({ action: 'chat', text: 'quítale lo lento y que dure media hora más' });
    st = last();
    expect(st.preview!.targetMs).toBe(60 * 60_000);
    expect(fake.state.searches.slice(searches).some((q) => /lento|quitale/i.test(q))).toBe(false);

    // Said for good: remembered.
    await send({ action: 'chat', text: 'odio la cumbia' });
    expect(last().tastes).toEqual([
      expect.objectContaining({ kind: 'less', what: 'genre', text: 'cumbia' }),
    ]);

    await send({ action: 'redo' });
    expect(last().preview!.songs.length).toBeGreaterThan(0);
  });
});

describe('playlist conversation: his music from Spotify in the prompt', () => {
  const profileOf = (stdin: string) => {
    const at = stdin.indexOf('Su música en Spotify:');
    return at < 0 ? '' : stdin.slice(at, stdin.indexOf('>>>', at));
  };

  it('gives Claude his top artists, his lists and his songs, and reads Spotify once for several turns', async () => {
    const { fake, send, calls } = setup();
    await send({ action: 'chat', text: 'rock como el que me gusta', minutes: 60 });
    const p = profileOf(calls()[0].stdin);
    expect(p).toContain('Artistas que más escucha:');
    expect(p).toContain('- últimas semanas: ');
    expect(p).toContain('Canciones que más escucha:');
    expect(p).toContain('Mis me gusta · Rock (');
    expect(p).toContain('Artistas con más canciones suyas');
    // "rock" finds the songs of his rock list first.
    expect(p).toMatch(
      /Canciones suyas que vienen al caso \(\d+ en total[\s\S]*\[[^\]]*Mis me gusta · Rock/,
    );
    expect(calls()[0].stdin).toContain('COMO EL QUE ÉL ESCUCHA');
    const reads = fake.callsTo(/^\/me\/top\/artists$/).length;
    await send({ action: 'chat', text: '¿por qué esa primero?' });
    expect(fake.callsTo(/^\/me\/top\/artists$/).length).toBe(reads);
    expect(profileOf(calls()[1].stdin)).not.toBe('');
  });

  it('filters the sample by the words of the request (a list called Anime)', async () => {
    const { fake, send, calls } = setup();
    const ids = fake.tracks.slice(-6).map((t) => t.id);
    fake.playlists.push({
      id: 'listaanime',
      name: 'Mis me gusta · Anime',
      ownerId: FAKE_OWNER_ID,
      trackIds: ids,
    });
    fake.library.add('listaanime');
    await send({ action: 'chat', text: 'un poco de anime', minutes: 30 });
    const p = profileOf(calls()[0].stdin);
    expect(p).toContain('Mis me gusta · Anime (6)');
    const lines = p.split('\n');
    const at = lines.findIndex((l) =>
      l.startsWith('Canciones suyas que vienen al caso (6 en total'),
    );
    expect(at).toBeGreaterThan(0);
    for (const l of lines.slice(at + 1, at + 7)) expect(l).toMatch(/\[.*Mis me gusta · Anime.*\]$/);
  });

  it('takes the songs Claude picks from his own straight from them, with no search', async () => {
    const { fake, send, last } = setup();
    await send({ action: 'chat', text: 'pon de lo mío', minutes: 30 });
    const st = last();
    expect(st.chat!.engine).toBe('claude');
    expect(st.preview!.songs.length).toBeGreaterThan(5);
    expect(fake.callsTo(/^\/search$/)).toHaveLength(0);
  });

  it('still knows his music when his liked songs are empty (it lives in his lists)', async () => {
    const { fake, send, calls } = setup();
    fake.liked.length = 0;
    await send({ action: 'chat', text: 'rock', minutes: 30 });
    const p = profileOf(calls()[0].stdin);
    expect(p).toMatch(/Artistas con más canciones suyas \(me gusta y sus listas, \d+ canciones/);
    expect(p).toContain('Mis me gusta · 80s (');
  });

  it('goes on without it when Spotify fails reading it', async () => {
    const { fake, send, calls, last } = setup();
    await send({ action: 'open' });
    fake.fault({ match: /^\/me\/top\/artists$/, status: 500, times: 20 });
    await send({ action: 'chat', text: 'rock para manejar', minutes: 30 });
    expect(calls()[0].stdin).not.toContain('Su música en Spotify');
    expect(calls()[0].stdin).toContain('Nada de pop infantil');
    expect(last().chat!.engine).toBe('claude');
    expect(last().preview!.songs.length).toBeGreaterThan(3);
  });
});
