import type { ClientMessage, FrascoStatus } from '../../../core/src/messages.js';

export const inputClass = 'py-2 px-4 bg-bg-dark border-2 border-border rounded-none text-text';
export const sectionTitle = 'text-lg text-accent-bright';
export const cardClass = 'flex flex-col gap-4 border-2 border-border p-6 bg-bg-dark';

export type Send = (msg: ClientMessage) => void;

/** What every tab gets: the status, a way to talk to the server, and the clock (ISO) for the records it writes. */
export interface TabProps {
  status: FrascoStatus;
  send: Send;
  ahora: () => string;
}
