import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import type { MandoStatus } from '../../../core/src/messages.js';
import type { ServerFeature } from '../../../server/src/serverFeature.js';
import {
  MANDO_DATA_FILE,
  MANDO_DEFAULT_GUIDE_NAME,
  MANDO_FLOOR_ID,
  MANDO_FLOOR_LABEL,
  MANDO_FLOOR_LEVEL,
  MANDO_GUIDE_NAME_MAX,
} from './constants.js';

export interface MandoFeatureOptions {
  /** The floor's starting layout (features/mando/planos/piso.json); none = an empty room. */
  floorLayout?: () => Record<string, unknown> | null;
  /** ~/.pixel-agents/mando.json (tests point it at a temp folder). */
  dataFile?: string;
}

/** The guide's name from mando.json (ajustes.guia), or the default. Only reads: a missing or broken file is no error. */
export function readGuideName(dataFile: string): string {
  try {
    const data = JSON.parse(fs.readFileSync(dataFile, 'utf8')) as unknown;
    const ajustes = (data as { ajustes?: unknown } | null)?.ajustes;
    const guia = (ajustes as { guia?: unknown } | null | undefined)?.guia;
    if (typeof guia === 'string' && guia.trim()) return guia.trim().slice(0, MANDO_GUIDE_NAME_MAX);
  } catch {
    // No file yet, or one that doesn't parse: the default name
  }
  return MANDO_DEFAULT_GUIDE_NAME;
}

/**
 * The HQ floor (features/mando): a floor of its own with the guide in the middle and the rooms its parts will fill
 * (the list, what's coming, projects, the workshop and, later, the agenda). For now it declares the floor and tells
 * the page the guide's name, read again each time a page opens.
 */
export function createMandoFeature(opts: MandoFeatureOptions = {}): ServerFeature {
  const dataFile = opts.dataFile ?? path.join(os.homedir(), '.pixel-agents', MANDO_DATA_FILE);

  return {
    name: 'mando',

    floors() {
      return [
        {
          id: MANDO_FLOOR_ID,
          level: MANDO_FLOOR_LEVEL,
          label: MANDO_FLOOR_LABEL,
          defaultLayout: opts.floorLayout?.() ?? null,
        },
      ];
    },

    handleClientMessage(msg, client) {
      if (msg.type === 'webviewReady' && client.privileged) {
        const status: MandoStatus = { type: 'mandoStatus', guia: readGuideName(dataFile) };
        client.send(status as unknown as Record<string, unknown>);
      }
      return false; // webviewReady is everyone's
    },
  };
}
