import type { GoogleApi } from './googleAccount.js';
import type { GoogleSession } from './googleFeature.js';

/** How long a read is shared: two rooms that read the same thing within this time ask Google once. */
export const LECTURA_COMPARTIDA_MS = 20_000;

export interface LecturaCompartidaOptions {
  ttlMs?: number;
  now?: () => number;
}

/**
 * Google calls where the same GET, asked by two rooms (the agenda and the HQ's "what's coming") at about the same
 * time, goes out once: a call in flight is shared, and its answer is reused for `ttlMs`. A failed read is not kept.
 * Any write (a call with a method other than GET) goes straight through and forgets every kept read, so whoever
 * wrote reads fresh. Reads that aren't the same URL are not shared.
 */
export function lecturaCompartida(
  api: GoogleApi,
  opts: LecturaCompartidaOptions = {},
): GoogleApi & { olvidar(): void } {
  const ttl = opts.ttlMs ?? LECTURA_COMPARTIDA_MS;
  const now = opts.now ?? Date.now;
  const kept = new Map<string, { at: number; answer: Promise<Record<string, unknown>> }>();
  const olvidar = () => kept.clear();
  const call: GoogleApi = async (url, init) => {
    if ((init?.method ?? 'GET').toUpperCase() !== 'GET' || init?.body !== undefined) {
      olvidar();
      try {
        return await api(url, init);
      } finally {
        olvidar();
      }
    }
    // Each caller gets its own copy: one room can't change what the other reads
    const hit = kept.get(url);
    if (hit && now() - hit.at < ttl) return hit.answer.then(structuredClone);
    const answer = api(url, init);
    const entry = { at: now(), answer };
    kept.set(url, entry);
    answer.catch(() => {
      if (kept.get(url) === entry) kept.delete(url);
    });
    return answer.then(structuredClone);
  };
  return Object.assign(call, { olvidar });
}

/**
 * The same Google session, with its calls going through one shared read (lecturaCompartida). Login, logout or
 * expiry forget what was kept.
 */
export function conLecturaCompartida(
  google: GoogleSession,
  opts: LecturaCompartidaOptions = {},
): GoogleSession {
  const api = lecturaCompartida((url, init) => google.api(url, init), opts);
  google.onChange(() => api.olvidar());
  return {
    get configured() {
      return google.configured;
    },
    get connected() {
      return google.connected;
    },
    get connectedAt() {
      return google.connectedAt;
    },
    hasScope: (scope) => google.hasScope(scope),
    api,
    download: (url) => google.download(url),
    reconnectInDays: () => google.reconnectInDays(),
    forget() {
      api.olvidar();
      google.forget();
    },
    onChange: (listener) => google.onChange(listener),
  };
}
