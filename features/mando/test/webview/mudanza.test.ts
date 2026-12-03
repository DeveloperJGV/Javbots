import * as fs from 'fs';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

import { agendaStore, isAgendaFurniture } from '../../../agenda/webview/agendaStore.js';
import { guiaDe, GUIAS } from '../../../conexiones/guia/guias.js';
import { abrirAgenda } from '../../webview/abrirAgenda.js';
import { MANDO_AGENDA_BUTTON } from '../../webview/constants.js';
import { mandoStore } from '../../webview/mandoStore.js';

// The agenda moves to the HQ (fase 5): its console is on the HQ floor and still opens its panel; the HQ panel has a
// button into it; the connections board's agenda row sends you to the new room.

const RAIZ = path.resolve(__dirname, '..', '..');
const REPO = path.resolve(RAIZ, '..', '..');
const PLAN = JSON.parse(fs.readFileSync(path.join(RAIZ, 'planos', 'piso.json'), 'utf8')) as {
  furniture: Array<{ type: string; row: number }>;
};

describe('la Agenda desde el HQ', () => {
  it('la consola está en el cuarto de abajo del HQ y es la pieza que abre el panel de la Agenda', () => {
    const consola = PLAN.furniture.find((f) => f.type === 'AGENDA_CONSOLE');
    expect(consola?.row).toBeGreaterThanOrEqual(10);
    expect(isAgendaFurniture(consola!.type)).toBe(true);
  });

  it('el botón del panel del HQ cierra el HQ y abre el panel de la Agenda (el suyo, sin copiarlo)', () => {
    agendaStore.close();
    mandoStore.open();
    expect(mandoStore.get().open).toBe(true);
    abrirAgenda();
    expect(mandoStore.get().open).toBe(false);
    expect(agendaStore.get().open).toBe(true);
    agendaStore.close();
    expect(MANDO_AGENDA_BUTTON.aria).toBe('Abrir la Agenda');
    // The panel's code stays in features/agenda: nothing of it in features/mando
    const panel = fs.readFileSync(path.join(RAIZ, 'webview', 'MandoPanel.tsx'), 'utf8');
    expect(panel).not.toMatch(/AgendaPanel/);
  });

  it('en Conexiones, la fila de la Agenda tiene su guía y apunta al cuarto nuevo', () => {
    const g = guiaDe({ id: 'google-tasks' } as Parameters<typeof guiaDe>[0], []);
    expect(g).toBe(GUIAS['google-tasks']);
    // Step 0 when it's off, step 1 when it's yellow (tablero.ts, rows of the rooms)
    expect(g.pasos[0].accion).toBe('conectarGoogle');
    expect(g.pasos[1].texto).toMatch(/HQ/);
    expect(g.pasos[1].texto).toMatch(/Agenda/);
  });
});

describe('nada personal en la mudanza', () => {
  it('ni nombres propios ni aparatos en los planos, scripts, guía y textos nuevos', () => {
    const archivos = [
      'features/mando/arte/plano.cjs',
      'features/mando/arte/agenda-migrar.cjs',
      'features/mando/planos/piso.json',
      'features/mando/webview/abrirAgenda.ts',
      'features/mando/webview/constants.ts',
      'features/mando/README.md',
      'features/agenda/arte/piso.cjs',
      'features/agenda/planos/piso.json',
      'features/agenda/README.md',
      'features/google/server/lecturaCompartida.ts',
      'features/conexiones/guia/guias.ts',
    ];
    const nombres = /\bPIXEL\b|\bPIX\b/;
    // Igual que en personajes.test.ts: la lista va en base64 para no escribir los nombres en el repo
    const prohibido = new RegExp(
      atob('em9yZG9ufGphdmllcnxlc3Bvc2F8Z2FsYXh5fFxiczI0XGJ8aXBob25lfG1hY2Jvb2s='),
      'i',
    );
    for (const f of archivos) {
      const texto = fs.readFileSync(path.join(REPO, f), 'utf8');
      const linea = texto.split('\n').find((l) => nombres.test(l) || prohibido.test(l));
      expect(linea, f).toBeUndefined();
    }
  });
});
