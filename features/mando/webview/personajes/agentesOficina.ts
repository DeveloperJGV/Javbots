import { sitsInOffice } from '../../../../core/src/offices.js';
import { officesStore } from '../../../../webview-ui/src/offices.js';
import type { AgenteResumen } from './estados.js';

/**
 * Los agentes de esta oficina, como los ve el HQ. La página solo dibuja agentes en la planta baja (y en cualquier otro
 * piso descarta sus mensajes), así que el HQ los sigue por su cuenta con los mismos mensajes del servidor: quién está,
 * si trabaja, si espera permiso y cuántos sub-agentes tiene. Solo cuenta los de esta oficina (su perfil se sienta
 * aquí); un compañero de equipo cuenta con su líder.
 */

interface Seguido {
  activo: boolean;
  permiso: boolean;
  /** Tareas con sub-agente vivas (parentToolId). */
  subs: Set<string>;
}

const agentes = new Map<number, Seguido>();
const ajenos = new Set<number>();

function aqui(profile: unknown): boolean {
  const { current, offices } = officesStore.get();
  return sitsInOffice(typeof profile === 'string' ? profile : undefined, current, offices);
}

function alta(id: number): void {
  if (!agentes.has(id)) agentes.set(id, { activo: false, permiso: false, subs: new Set() });
}

/** Un mensaje del servidor (todos pasan por aquí; los que no son de agentes se ignoran). */
export function seguirMensaje(mensaje: { type: string }): void {
  const msg = mensaje as { type: string; [k: string]: unknown };
  const id = typeof msg.id === 'number' ? msg.id : undefined;
  switch (msg.type) {
    case 'existingAgents': {
      const profiles = (msg.profiles ?? {}) as Record<number, string>;
      for (const a of (msg.agents ?? []) as number[]) {
        if (aqui(profiles[a])) alta(a);
        else ajenos.add(a);
      }
      return;
    }
    case 'agentCreated': {
      if (id === undefined) return;
      const lider = msg.parentAgentId;
      const fuera = typeof lider === 'number' ? ajenos.has(lider) : !aqui(msg.profile);
      if (fuera) ajenos.add(id);
      else alta(id);
      return;
    }
    case 'agentClosed':
      if (id !== undefined) {
        agentes.delete(id);
        ajenos.delete(id);
      }
      return;
  }
  const a = id === undefined ? undefined : agentes.get(id);
  if (!a) return;
  switch (msg.type) {
    case 'agentStatus':
      a.activo = msg.status === 'active' || msg.status === 'thinking';
      if (!a.activo) a.subs.clear();
      return;
    case 'agentToolStart':
      a.activo = true;
      return;
    case 'agentToolPermission':
    case 'subagentToolPermission':
      a.permiso = true;
      return;
    case 'agentToolPermissionClear':
      a.permiso = false;
      return;
    case 'subagentToolStart':
      if (typeof msg.parentToolId === 'string') a.subs.add(msg.parentToolId);
      return;
    case 'subagentClear':
      if (typeof msg.parentToolId === 'string') a.subs.delete(msg.parentToolId);
      return;
    case 'agentToolsClear':
      a.subs.clear();
      a.permiso = false;
      return;
  }
}

/** Los agentes de esta oficina ahora. */
export function agentesOficina(): AgenteResumen[] {
  return [...agentes.values()].map((a) => ({
    activo: a.activo,
    permiso: a.permiso,
    subagentes: a.subs.size,
  }));
}

/** Para las pruebas: olvida todo. */
export function olvidarAgentes(): void {
  agentes.clear();
  ajenos.clear();
}
