import * as fs from 'node:fs';

import type { FakeSpotify } from './fakeSpotify.js';

/** The fake Spotify's songs as the fake Claude reads them (claudeFalso.mjs, FALSO_CATALOGO). */
export function writeFakeCatalog(fake: FakeSpotify, file: string): void {
  const artist = new Map(fake.artists.map((a) => [a.id, a]));
  const songs = fake.tracks.map((t) => {
    const a = artist.get(t.artistId)!;
    return { artist: a.name, title: t.name, genres: a.genres };
  });
  fs.writeFileSync(file, JSON.stringify(songs));
}
