/**
 * Lo que nunca debe quedar escrito en el repo público (nombres, aparatos y cuentas personales). La lista va en base64
 * para que los nombres que busca no queden escritos en el repo; la comparten las pruebas de «nada personal».
 */
export const PROHIBIDO = new RegExp(
  atob(
    'em9yZG9ufGphdmllcnxlc3Bvc2F8Z2FsYXh5fFxiczI0XGJ8aXBob25lfG1hY2Jvb2t8ZnJpa2l2ZXJzb3xndWFyZGlhbmVzfFxicG9sbGlcYg==',
  ),
  'i',
);
