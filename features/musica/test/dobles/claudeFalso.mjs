#!/usr/bin/env node
// A fake `claude -p` for the playlist conversation (tests and the isolated test office): never touches the network.
// It answers from a catalog of the fake Spotify's songs (FALSO_CATALOGO, written by servidor.ts --catalogo or by the
// tests): builds a list, swaps one, adds similar ones, redoes it, notes "nada de <género>" as a taste, and always
// slips in one song that doesn't exist so the office has to ask for a refill.
// FALSO_MODO: auto (default) | pocas (a short list) | roto (not JSON) | falla (an error envelope) | lento (never answers in time).
// FALSO_AUTH: suscripcion (default) | sin-sesion. FALSO_LOG (optional) gets one JSON line per call.
import * as fs from 'fs';

const fold = (t) =>
  t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

if (process.argv[2] === 'auth') {
  const auth = process.env.FALSO_AUTH ?? 'suscripcion';
  const status = (o) => process.stdout.write(JSON.stringify({ apiProvider: 'firstParty', ...o }));
  if (auth === 'sin-sesion') status({ loggedIn: false, authMethod: 'none' });
  else status({ loggedIn: true, authMethod: 'claude.ai', subscriptionType: 'pro' });
} else {
  let stdin = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => (stdin += d));
  // FALSO_ESPERA (ms): answers late, like the real one (the office shows its spinning record meanwhile).
  process.stdin.on('end', () =>
    setTimeout(() => main(stdin), Number(process.env.FALSO_ESPERA ?? 0)),
  );
}

function envelope(extra) {
  return JSON.stringify({
    type: 'result',
    subtype: 'success',
    is_error: false,
    num_turns: 2,
    result: '',
    total_cost_usd: 0.004,
    ...extra,
  });
}

/** Lines of the first <<< … >>> block after `title`. */
function block(prompt, title) {
  const at = prompt.indexOf(title);
  if (at < 0) return [];
  const open = prompt.indexOf('<<<', at);
  const close = prompt.indexOf('>>>', open);
  if (open < 0 || close < 0) return [];
  return prompt
    .slice(open + 3, close)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

const songOf = (l) => {
  const m = /^(?:\d+\. )?(.+?) — (.+)$/.exec(l);
  return m ? { artista: m[1], titulo: m[2] } : undefined;
};
const key = (s) => `${fold(s.artista)}|${fold(s.titulo)}`;

function main(prompt) {
  if (process.env.FALSO_LOG) {
    fs.appendFileSync(
      process.env.FALSO_LOG,
      JSON.stringify({ argv: process.argv.slice(2), stdin: prompt, cwd: process.cwd() }) + '\n',
    );
  }
  const mode = process.env.FALSO_MODO ?? 'auto';
  if (mode === 'roto') return void process.stdout.write('esto no es json');
  if (mode === 'falla')
    return void process.stdout.write(
      envelope({ subtype: 'error_during_execution', is_error: true, result: 'límite de uso' }),
    );
  if (mode === 'lento') return void setTimeout(() => {}, 60_000);

  const catalog = JSON.parse(fs.readFileSync(process.env.FALSO_CATALOGO, 'utf8'));
  const all = catalog.map((c) => ({ artista: c.artist, titulo: c.title, genres: c.genres }));
  const out = (structured) => process.stdout.write(envelope({ structured_output: structured }));

  // ── Refill round ──
  if (prompt.includes('Estas canciones que propusiste')) {
    const count = Number(/Dame (\d+) canciones/.exec(prompt)?.[1] ?? 3);
    const have = new Set(block(prompt, 'La lista va así').map(songOf).filter(Boolean).map(key));
    return out({ canciones: all.filter((s) => !have.has(key(s))).slice(-count) });
  }

  const asked = Number(/unas (\d+) canciones/.exec(prompt)?.[1] ?? 15);
  // pocas: too few songs, so the office has to ask for a refill.
  const want = mode === 'pocas' ? Math.ceil(asked / 3) : asked;
  const talk = block(prompt, 'La plática hasta ahora');
  const last =
    [...talk]
      .reverse()
      .find((l) => l.startsWith('Persona: '))
      ?.slice(9) ?? '';
  const current = block(prompt, 'La lista como está ahora').map(songOf).filter(Boolean);
  const bin = new Set(block(prompt, 'En el bote').map(songOf).filter(Boolean).map(key));
  const lessGenres = block(prompt, 'Gustos guardados')
    .map((l) => /^- No quiere: género «(.+)»$/.exec(l)?.[1])
    .filter(Boolean)
    .map(fold);
  const gustos = [];
  // Like the real one: every "nada de X" is followed for this list; only "nunca"/"odio"… goes to the tastes.
  const nada = /(?:nada de|nunca me pongas|odio(?: la| el)?) ([a-záéíóúñ ]+?)(?:[,.]|$)/i.exec(
    last,
  );
  // FALSO_ANOTA_TODO: notes every "nada de" as a taste (a model that over-reads; the office must not keep it).
  const forGood =
    /nunca|odio|no me gusta|me encanta|siempre/i.test(last) || !!process.env.FALSO_ANOTA_TODO;
  if (nada) {
    if (forGood) gustos.push({ tipo: 'menos', que: 'genero', texto: nada[1].trim() });
    lessGenres.push(fold(nada[1]));
  }
  const usable = all.filter(
    (s) => !bin.has(key(s)) && !s.genres.some((g) => lessGenres.includes(fold(g))),
  );
  const inList = new Set(current.map(key));

  const swap = /^Cambia «(.+)» de (.+?) por/.exec(last);
  if (swap) {
    const other =
      usable.find((s) => fold(s.artista) === fold(swap[2]) && !inList.has(key(s))) ??
      usable.find((s) => !inList.has(key(s)));
    const canciones = current.map((s) =>
      fold(s.titulo) === fold(swap[1]) && other
        ? { artista: other.artista, titulo: other.titulo }
        : s,
    );
    return out({
      mensaje: `Va, cambié «${swap[1]}» por «${other?.titulo}».`,
      cambiaLista: true,
      canciones,
    });
  }
  const more = /^Agrega (\d+) canciones parecidas a «(.+)» de (.+?),/.exec(last);
  if (more) {
    const extra = usable
      .filter((s) => fold(s.artista) === fold(more[3]) && !inList.has(key(s)))
      .slice(0, Number(more[1]))
      .map(({ artista, titulo }) => ({ artista, titulo }));
    const at = current.findIndex((s) => fold(s.titulo) === fold(more[2]));
    const canciones = [...current.slice(0, at + 1), ...extra, ...current.slice(at + 1)];
    return out({
      mensaje: `Te puse ${extra.length} de ${more[3]} justo después.`,
      cambiaLista: true,
      canciones,
    });
  }
  if (/\?\s*$/.test(last) && current.length > 0) {
    return out({
      mensaje: 'Buena pregunta: la armé pensando en que fluya de menos a más.',
      cambiaLista: false,
    });
  }

  // ── "de lo mío": his own songs, as the prompt lists them under "Su música en Spotify" ──
  if (/de lo m[ií]o|lo que me gusta/i.test(last)) {
    const lines = block(prompt, 'Su música en Spotify');
    const from = lines.findIndex((l) => /^(Canciones suyas|Otras canciones suyas)/.test(l));
    const mine = (from < 0 ? [] : lines.slice(from))
      .filter((l) => l.startsWith('- ') && l.includes(' — '))
      .map((l) => songOf(l.slice(2).replace(/\s*\[[^\]]*\]$/, '')))
      .filter(Boolean)
      .filter((s) => !bin.has(key(s)));
    return out({
      mensaje: `Te armé ${Math.min(want, mine.length)} de las tuyas.`,
      titulo: 'De lo mío',
      cambiaLista: true,
      canciones: mine.slice(0, want),
    });
  }

  // ── A new list (or a redo): an artist or genre named in what was said, otherwise a mix ──
  const said = fold(talk.filter((l) => l.startsWith('Persona: ')).join(' '));
  const byArtist = usable.filter((s) => said.includes(fold(s.artista)));
  const byGenre = usable.filter((s) => s.genres.some((g) => said.includes(fold(g))));
  let pool = byArtist.length ? byArtist : byGenre.length ? byGenre : usable;
  if (/^Rehaz/.test(last)) pool = pool.filter((s) => !inList.has(key(s)));
  if (pool.length < want) pool = [...pool, ...usable.filter((s) => !pool.includes(s))];
  const step = Math.max(1, Math.floor(pool.length / want));
  const picked = [];
  for (let i = 0; i < pool.length && picked.length < want; i += step)
    picked.push({ artista: pool[i].artista, titulo: pool[i].titulo });
  picked.splice(1, 0, { artista: 'Nadie Conocido', titulo: 'Canción que no existe' });
  return out({
    mensaje: /^Rehaz/.test(last)
      ? 'Listo, otra selección con la misma idea.'
      : `Te armé ${picked.length - 1} canciones con esa onda. ¿Le cambio algo?`,
    titulo: 'Para la noche',
    cambiaLista: true,
    canciones: picked,
    ...(gustos.length ? { gustos } : {}),
  });
}
