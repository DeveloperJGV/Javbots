import { timingSafeEqual } from 'crypto';
import type { FastifyInstance } from 'fastify';
import * as os from 'os';
import * as path from 'path';

import type { HumoStatus } from '../../../core/src/messages.js';
import type { FeatureClient, ServerFeature } from '../../../server/src/serverFeature.js';
import { HUMO_DIR, HUMO_PHOTO_ROUTE } from './constants.js';
import { readFolder, readPhoto } from './humoData.js';

export interface HumoFeatureOptions {
  /** The office's own token: the photos are only served to pages that have it. */
  officeToken: () => string | null;
  /** ~/.pixel-agents/humo (tests point it at a temp folder). */
  dir?: string;
}

function sameToken(given: string, wanted: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(wanted);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * The log of the roof's lounge («Humo y Estrellas»), read only: the postcards, the jars and the month's stars come
 * from the app's backup in ~/.pixel-agents/humo/. It's read when a page opens and when its panel opens; nothing is
 * watched, created or written. Only pages with the office's token get it.
 */
export function createHumoFeature(opts: HumoFeatureOptions): ServerFeature {
  const dir = opts.dir ?? path.join(os.homedir(), '.pixel-agents', HUMO_DIR);

  function status(): HumoStatus {
    const read = readFolder(dir);
    const base = { type: 'humoStatus' as const, records: [], categories: [], skipped: 0 };
    return read.state === 'vacio' ? { ...base, state: 'vacio' } : { ...base, ...read };
  }
  const sendTo = (client: FeatureClient) =>
    client.send(status() as unknown as Record<string, unknown>);

  return {
    name: 'humo',

    registerRoutes(app: FastifyInstance) {
      app.get(HUMO_PHOTO_ROUTE, async (request, reply) => {
        const token = String((request.query as Record<string, unknown>).token ?? '');
        const office = opts.officeToken();
        if (!office || !sameToken(token, office))
          return reply.code(401).send({ error: 'unauthorized' });
        const bytes = readPhoto(dir, (request.params as Record<string, unknown>).file);
        if (!bytes) return reply.code(404).send({ error: 'not found' });
        return reply
          .header('Cache-Control', 'private, max-age=3600')
          .header('X-Content-Type-Options', 'nosniff')
          .type('image/jpeg')
          .send(bytes);
      });
    },

    handleClientMessage(msg, client) {
      if (!client.privileged) return false;
      if (msg.type === 'webviewReady') {
        sendTo(client);
        return false; // the core handler still runs
      }
      if (msg.type !== 'refreshHumo') return false;
      sendTo(client);
      return true;
    },
  };
}
