import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import { LOG_PREFIX, MUSIC_ACCOUNT_LABEL_MAX, MUSIC_CONFIG_FILE } from './constants.js';

/** ~/.pixel-agents/music.json */
export interface MusicConfig {
  /** Show the music column and animate the turntable. Absent = automatic: on only where Spicetify is installed. */
  enabled?: boolean;
  /** Music-only bearer token: it can post the current track and nothing else. */
  token: string;
  /**
   * Port for other screens on the local network (read-only: song, lyrics, cover; same token).
   * Absent = off. Set by hand in music.json.
   */
  screenPort?: number;
  /** Client ID of a Spotify app (dashboard) so the office can read the account's playback without Spicetify. */
  spotifyClientId?: string;
  /** Session with that app (written at login, removed on disconnect or when Spotify revokes it). */
  spotifyRefreshToken?: string;
  /** Permissions Spotify granted to that session (space separated); removed with it. */
  spotifyScopes?: string;
  /** How often to ask Spotify while paused or silent, in ms (5000-60000; absent = 15000). Set by hand. */
  spotifyIdlePollMs?: number;
  /**
   * Optional second account, read-only (what plays, never a command): its own session with the same app, asked only
   * while the main account is quiet or stuck. Written at its login, removed on disconnect or revocation.
   */
  spotifyGuestRefreshToken?: string;
  spotifyGuestScopes?: string;
  /** What GET /api/music/now and the panel call each account (absent = "principal" / "invitada"). Set by hand. */
  spotifyMainLabel?: string;
  spotifyGuestLabel?: string;
}

/** A label set by hand: trimmed, short, else undefined. */
function label(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.trim().slice(0, MUSIC_ACCOUNT_LABEL_MAX);
  return text || undefined;
}

function validPort(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1024 && value <= 65535;
}

function configPath(): string {
  return path.join(os.homedir(), '.pixel-agents', MUSIC_CONFIG_FILE);
}

/** Read the feature config; creates (and saves) a token the first time. */
export function readMusicConfig(): MusicConfig {
  let raw: Partial<MusicConfig> = {};
  try {
    raw = JSON.parse(fs.readFileSync(configPath(), 'utf-8')) as Partial<MusicConfig>;
  } catch {
    // missing or unreadable: defaults below
  }
  const config: MusicConfig = {
    ...(typeof raw.enabled === 'boolean' ? { enabled: raw.enabled } : {}),
    token:
      typeof raw.token === 'string' && raw.token.length >= 16 ? raw.token : crypto.randomUUID(),
    ...(validPort(raw.screenPort) ? { screenPort: raw.screenPort } : {}),
    ...(typeof raw.spotifyClientId === 'string' && raw.spotifyClientId.trim()
      ? { spotifyClientId: raw.spotifyClientId.trim() }
      : {}),
    ...(typeof raw.spotifyRefreshToken === 'string' && raw.spotifyRefreshToken
      ? { spotifyRefreshToken: raw.spotifyRefreshToken }
      : {}),
    ...(typeof raw.spotifyIdlePollMs === 'number' && Number.isFinite(raw.spotifyIdlePollMs)
      ? { spotifyIdlePollMs: raw.spotifyIdlePollMs }
      : {}),
    ...(typeof raw.spotifyScopes === 'string' && raw.spotifyRefreshToken
      ? { spotifyScopes: raw.spotifyScopes.trim() }
      : {}),
    ...(typeof raw.spotifyGuestRefreshToken === 'string' && raw.spotifyGuestRefreshToken
      ? { spotifyGuestRefreshToken: raw.spotifyGuestRefreshToken }
      : {}),
    ...(typeof raw.spotifyGuestScopes === 'string' && raw.spotifyGuestRefreshToken
      ? { spotifyGuestScopes: raw.spotifyGuestScopes.trim() }
      : {}),
    ...(label(raw.spotifyMainLabel) ? { spotifyMainLabel: label(raw.spotifyMainLabel) } : {}),
    ...(label(raw.spotifyGuestLabel) ? { spotifyGuestLabel: label(raw.spotifyGuestLabel) } : {}),
  };
  if (config.token !== raw.token) writeMusicConfig(config);
  return config;
}

/** Atomic write (tmp + rename), private to the user. Failures are logged, never thrown. */
export function writeMusicConfig(config: MusicConfig): void {
  const file = configPath();
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(config, null, 2) + '\n', { mode: 0o600 });
    fs.renameSync(tmp, file);
  } catch (err) {
    console.warn(`${LOG_PREFIX} No se pudo guardar ${MUSIC_CONFIG_FILE}:`, err);
  }
}
