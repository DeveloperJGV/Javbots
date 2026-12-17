# Isaac

El muñeco que llora en el Estudio de la planta baja (el mueble `ISAAC`, de 16x16).

## Baile (`isaacDance.ts`)

Con 11 clics seguidos se pone un afro rosa y lentes, y baila 9 segundos con su música y confeti. Una pausa de más de
2.5 s entre clics empieza la cuenta otra vez.

## Disfraces (`isaacDisfraces.ts`, `isaacVestido.ts`)

Isaac se viste según el **catálogo de videos terminados** del estudio (`features/estudio`). Cada familia de cortinillas
tiene su disfraz, y la familia es lo que va antes del primer « - » en el nombre del archivo (por ejemplo, «Mordor -
cierre - vertical.mp4»). Hay 11 familias con dibujo: Fiel, Ambiciosa, Isaac, Tormenta, Moneda, Sótano, Mordor, Guerra,
Fortnite POV, DBD POV y SNAP POV. Una familia sin dibujo no da disfraz.

- Por defecto se pone el de la cortinilla más reciente.
- Un clic pasa al siguiente disfraz, en el orden de la cortinilla más reciente de cada familia. El clic después del
  último se lo quita, y el siguiente empieza otra vez.
- Solo el primer clic de una racha cambia el disfraz; los demás cuentan para el baile. Así, con los 11 clics baila con
  el disfraz que le tocó: brinca, gira y suelta confeti, pero sin el afro. Sin disfraz, baila con el afro como siempre.
- Sin catálogo, o si ninguna familia tiene dibujo, Isaac se ve como siempre.
- La elección vive en la página y no se guarda: al recargar, vuelve al disfraz de la cortinilla más reciente.

Cada dibujo mide 26x26 y lleva a Isaac en (5, 8). Se sube y se corre a la izquierda lo necesario para que Isaac quede
en los mismos píxeles, quieto, brincando o girado, y se dibuja con el mismo orden de profundidad que el mueble. Los
dibuja `arte/isaac/disfraces.py`, que escribe `../sprites/isaacDisfracesArte.ts`; ese archivo no se edita a mano.

### Enchufe del catálogo

Cuando el estudio lea su catálogo, hay que pasarle a `isaacDisfraces.setCortinillas(nombres)` (de `isaacVestido.ts`)
los nombres de los archivos de las secciones del grupo «Cortinillas», **del más reciente al más viejo**. En las pruebas
de punta a punta (`__PIXEL_AGENTS_E2E`), `window.__isaacDisfraces.cortinillas([...])` hace lo mismo con un catálogo
de prueba.
