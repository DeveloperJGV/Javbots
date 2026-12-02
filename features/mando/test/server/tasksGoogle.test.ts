import { describe, expect, it } from 'vitest';

import { GOOGLE_TOKEN_URL } from '../../../google/server/constants.js';
import { createGoogleAccount, type Fetcher } from '../../../google/server/googleAccount.js';
import { TASKS_API } from '../../server/constants.js';
import { createMandoTasksGoogle } from '../../server/tasksGoogle.js';

interface Llamada {
  method: string;
  url: string;
  body?: unknown;
}

const json = (status: number, body: unknown) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

/** A fake Google: the token endpoint and a few Tasks answers, by method and path. */
function falso(respuestas: Record<string, (url: URL, body: unknown) => Response>) {
  const llamadas: Llamada[] = [];
  const fetcher: Fetcher = async (url, init) => {
    if (url === GOOGLE_TOKEN_URL) return json(200, { access_token: 'tok', expires_in: 3600 });
    const u = new URL(url);
    const body = init.body ? (JSON.parse(init.body) as unknown) : undefined;
    const method = init.method ?? 'GET';
    llamadas.push({ method, url, body });
    expect(init.headers.Authorization).toBe('Bearer tok');
    const ruta = `${method} ${u.pathname.replace('/tasks/v1', '')}`;
    const r = respuestas[ruta];
    return r ? r(u, body) : json(404, { error: { message: 'Not Found' } });
  };
  const cuenta = createGoogleAccount({
    clientId: 'c',
    clientSecret: 's',
    redirectUri: () => 'http://127.0.0.1/cb',
    refreshToken: 'r',
    onSession: () => {},
    fetcher,
  });
  return { cliente: createMandoTasksGoogle(cuenta.api), llamadas };
}

const tareaRaw = {
  id: 'g1',
  title: 'Pagar',
  notes: 'x\n[mando:v1 id=abcdefghij n=1 o=suelta]',
  due: '2026-12-05T00:00:00.000Z',
  status: 'needsAction',
  updated: '2026-12-02T10:00:00.000Z',
};

describe('cliente real de Google Tasks (fetch falso)', () => {
  it('busca la lista por nombre exacto en todas las páginas, y la más vieja si hay dos', async () => {
    const { cliente } = falso({
      'GET /users/@me/lists': (u) =>
        u.searchParams.get('pageToken')
          ? json(200, {
              items: [
                { id: 'L3', title: 'Mando' },
                { id: 'L4', title: 'Mando' },
              ],
            })
          : json(200, {
              items: [
                { id: 'L1', title: 'mando' },
                { id: 'L2', title: 'Jardín' },
              ],
              nextPageToken: 'p2',
            }),
    });
    expect(await cliente.buscarOCrearLista('Mando')).toEqual({ id: 'L3', creada: false });
    expect(await cliente.buscarOCrearLista('Mando', 'L4')).toEqual({ id: 'L4', creada: false });
  });

  it('crea la lista si no existe', async () => {
    const { cliente, llamadas } = falso({
      'GET /users/@me/lists': () => json(200, { items: [] }),
      'POST /users/@me/lists': () => json(200, { id: 'LN', title: 'Mando' }),
    });
    expect(await cliente.buscarOCrearLista('Mando')).toEqual({ id: 'LN', creada: true });
    expect(llamadas[1]).toMatchObject({ method: 'POST', body: { title: 'Mando' } });
  });

  it('lista con hechas y ocultas, pagina, salta las borradas y corta due a su día', async () => {
    const { cliente, llamadas } = falso({
      'GET /lists/L1/tasks': (u) =>
        u.searchParams.get('pageToken')
          ? json(200, { items: [{ ...tareaRaw, id: 'g3', deleted: true }] })
          : json(200, {
              items: [
                tareaRaw,
                {
                  id: 'g2',
                  title: 'Hecha',
                  status: 'completed',
                  completed: '2026-12-01T00:00:00Z',
                  updated: 'u',
                },
              ],
              nextPageToken: 'n',
            }),
    });
    const ts = await cliente.listar('L1');
    expect(ts).toEqual([
      {
        id: 'g1',
        title: 'Pagar',
        notes: tareaRaw.notes,
        due: '2026-12-05',
        status: 'needsAction',
        updated: tareaRaw.updated,
      },
      {
        id: 'g2',
        title: 'Hecha',
        notes: '',
        status: 'completed',
        completed: '2026-12-01T00:00:00Z',
        updated: 'u',
      },
    ]);
    const q = new URL(llamadas[0].url).searchParams;
    expect(q.get('showCompleted')).toBe('true');
    expect(q.get('showHidden')).toBe('true');
  });

  it('crea, actualiza (fecha, quitar fecha, palomear, despalomear) y borra', async () => {
    const { cliente, llamadas } = falso({
      'POST /lists/L1/tasks': (_u, b) => json(200, { ...tareaRaw, ...(b as object), id: 'g9' }),
      'PATCH /lists/L1/tasks/g1': (_u, b) => json(200, { ...tareaRaw, ...(b as object) }),
      'DELETE /lists/L1/tasks/g1': () => json(204, null),
    });
    const hecha = await cliente.crear('L1', { title: 'N', notes: 'm', due: '2026-12-07' });
    expect(hecha.id).toBe('g9');
    expect(llamadas[0].body).toEqual({ title: 'N', notes: 'm', due: '2026-12-07T00:00:00.000Z' });
    await cliente.actualizar('L1', 'g1', { due: null, status: 'needsAction' });
    expect(llamadas[1].body).toEqual({ due: null, status: 'needsAction', completed: null });
    await cliente.actualizar('L1', 'g1', { status: 'completed', title: 'T' });
    expect(llamadas[2].body).toEqual({ title: 'T', status: 'completed' });
    await cliente.borrar('L1', 'g1');
    expect(llamadas[3]).toMatchObject({ method: 'DELETE' });
  });

  it('una tarea que ya no existe: leer da null, actualizar da null, borrar no falla', async () => {
    const { cliente } = falso({});
    expect(await cliente.leer('L1', 'gx')).toBeNull();
    expect(await cliente.actualizar('L1', 'gx', { title: 'a' })).toBeNull();
    await expect(cliente.borrar('L1', 'gx')).resolves.toBeUndefined();
  });

  it('un error de Google que no es 404 sube', async () => {
    const { cliente } = falso({
      'GET /lists/L1/tasks': () => json(500, { error: { message: 'boom' } }),
    });
    await expect(cliente.listar('L1')).rejects.toThrow(/500/);
  });

  it('las URLs van a la API de Tasks', () => {
    expect(TASKS_API).toBe('https://tasks.googleapis.com/tasks/v1');
  });
});
