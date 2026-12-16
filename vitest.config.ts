import { defineConfig } from 'vitest/config';

// Las pruebas se corren desde server/ y webview-ui/ (npm test), cada una con su configuración. Esta es el seguro para
// quien corra vitest desde la raíz: sin el HOME de mentiras de isolateHome, las del servidor escriben en el
// ~/.pixel-agents de verdad.
export default defineConfig({
  test: {
    setupFiles: ['server/__tests__/setup/isolateHome.ts'],
  },
});
