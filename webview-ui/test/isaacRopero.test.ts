import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ROPERO_ADIOS_MS, ROPERO_TOQUE_MS, roperoStore } from '../src/office/isaac/ropero.js';

// The wardrobe's tab and menu state: the tab follows the mouse over Isaac, a tap keeps it a few seconds, a right click
// or the tab opens the menu, and an open menu never hides by itself.

const ancla = { x: 100, y: 40 };

describe('el estado del ropero', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    roperoStore.cerrar();
    vi.useRealTimers();
  });

  it('la pestaña sale al pasar el ratón y se va un momento después de salir', () => {
    roperoStore.mostrar(ancla);
    expect(roperoStore.get()).toEqual({ ancla, abierto: false });
    roperoStore.ocultarEn(ROPERO_ADIOS_MS);
    vi.advanceTimersByTime(ROPERO_ADIOS_MS - 1);
    expect(roperoStore.get().ancla).not.toBeNull();
    vi.advanceTimersByTime(2);
    expect(roperoStore.get().ancla).toBeNull();
  });

  it('volver a pasar el ratón cancela el adiós (llegar a la pestaña)', () => {
    roperoStore.mostrar(ancla);
    roperoStore.ocultarEn(ROPERO_ADIOS_MS);
    roperoStore.mostrar(ancla);
    vi.advanceTimersByTime(ROPERO_ADIOS_MS * 3);
    expect(roperoStore.get().ancla).toEqual(ancla);
  });

  it('un toque (teléfono) la deja unos segundos y luego se va sola', () => {
    roperoStore.toque(ancla);
    vi.advanceTimersByTime(ROPERO_TOQUE_MS - 1);
    expect(roperoStore.get().ancla).not.toBeNull();
    vi.advanceTimersByTime(2);
    expect(roperoStore.get().ancla).toBeNull();
  });

  it('el menú abierto no se esconde solo; se cierra con cerrar', () => {
    roperoStore.abrir(ancla); // right click: no tab needed first
    expect(roperoStore.get().abierto).toBe(true);
    roperoStore.ocultarEn(ROPERO_ADIOS_MS);
    vi.advanceTimersByTime(ROPERO_TOQUE_MS * 2);
    expect(roperoStore.get().abierto).toBe(true);
    roperoStore.cerrar();
    expect(roperoStore.get()).toEqual({ ancla: null, abierto: false });
  });

  it('abrir desde la pestaña usa su ancla; sin pestaña ni ancla no abre nada', () => {
    roperoStore.abrir();
    expect(roperoStore.get().abierto).toBe(false);
    roperoStore.mostrar(ancla);
    roperoStore.abrir();
    expect(roperoStore.get()).toEqual({ ancla, abierto: true });
  });
});
