import { describe, expect, it } from 'vitest';

import { GOOGLE_TOKEN_URL } from '../../../google/server/constants.js';
import { createGoogleAccount, type Fetcher } from '../../../google/server/googleAccount.js';
import { createMandoLecturaGoogle } from '../../server/lecturaGoogle.js';

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

describe('lectura real de Google (fetch falso)', () => {
  it('solo hace GET, pagina, y lee calendarios, eventos, listas y pendientes', async () => {
    const metodos: string[] = [];
    const urls: URL[] = [];
    const fetcher: Fetcher = async (url, init) => {
      if (url === GOOGLE_TOKEN_URL) return json({ access_token: 'tok', expires_in: 3600 });
      metodos.push(init.method ?? 'GET');
      const u = new URL(url);
      urls.push(u);
      if (u.pathname.endsWith('/calendarList'))
        return u.searchParams.get('pageToken')
          ? json({ items: [{ id: 'c2', summary: 'Otro', summaryOverride: 'Mío' }] })
          : json({ items: [{ id: 'c1', summary: 'Casa' }], nextPageToken: 'p2' });
      if (u.pathname.includes('/events')) return json({ items: [{ id: 'e1', summary: 'X' }] });
      if (u.pathname.endsWith('/users/@me/lists'))
        return json({ items: [{ id: 'L', title: 'Cuidados' }] });
      if (u.pathname.endsWith('/tasks'))
        return json({
          items: [
            { id: 't', title: 'Regar', status: 'needsAction', due: '2026-12-03T00:00:00.000Z' },
          ],
        });
      return new Response('{}', { status: 404 });
    };
    const cuenta = createGoogleAccount({
      clientId: 'c',
      clientSecret: 's',
      redirectUri: () => 'http://127.0.0.1/cb',
      refreshToken: 'r',
      onSession: () => {},
      fetcher,
    });
    const l = createMandoLecturaGoogle(cuenta.api);
    expect(await l.calendarios()).toEqual([
      { id: 'c1', nombre: 'Casa' },
      { id: 'c2', nombre: 'Mío' },
    ]);
    const desde = new Date('2026-12-02T06:00:00Z');
    expect(await l.eventos('a@b c', desde, new Date('2026-12-16T06:00:00Z'))).toHaveLength(1);
    const ev = urls.find((u) => u.pathname.includes('/events'))!;
    expect(ev.pathname).toContain(encodeURIComponent('a@b c'));
    expect(ev.searchParams.get('singleEvents')).toBe('true');
    expect(ev.searchParams.get('timeMin')).toBe(desde.toISOString());
    expect(await l.listas()).toEqual([{ id: 'L', nombre: 'Cuidados' }]);
    const p = await l.pendientes('L');
    expect(p.map((t) => [t.title, t.due])).toEqual([['Regar', '2026-12-03']]);
    expect(urls.at(-1)!.searchParams.get('showCompleted')).toBe('false');
    expect(new Set(metodos)).toEqual(new Set(['GET']));
  });
});
