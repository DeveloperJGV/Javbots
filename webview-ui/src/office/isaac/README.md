# Isaac

El muñeco que llora en el Estudio de la planta baja (el mueble `ISAAC`, de 16x16).

## Baile (`isaacDance.ts`)

Con 11 clics seguidos se pone un afro rosa y lentes, y baila 9 segundos con su música y confeti. Una pausa de más de
2.5 s entre clics empieza la cuenta otra vez.

## Disfraces (`isaacDisfraces.ts`, `isaacVestido.ts`, `IsaacRopero.tsx`, `ropero.ts`)

Hay 12 disfraces, uno por familia de cortinillas del **catálogo de videos terminados** del estudio
(`features/estudio`). La familia es lo que va antes del primer « - » en el nombre del archivo (por ejemplo, «Mordor -
cierre - vertical.mp4»): Fiel, Ambiciosa, Isaac, Tormenta, Moneda, Sótano, Mordor, Guerra, Fortnite POV, DBD POV,
SNAP POV y Arcadia. Una familia sin dibujo no da disfraz (las funciones puras `familiaDeArchivo`, `disfrazDeFamilia` y
`disfracesDeArchivos` siguen ahí; el ropero las usa para marcar cuáles ya tienen cortinilla).

Qué trae puesto es una **elección**, que se guarda en el navegador (`javbots.isaac.disfraz` en `localStorage`; si el
almacenamiento está bloqueado, dura hasta recargar):

- **Diario** (la de fábrica): cada día se pone uno distinto de los seis **de juegos** (Mordor, Guerra, Fortnite, DBD,
  SNAP y Arcadia), pero solo de los que ya tienen familia en el catálogo. Cambia a medianoche hora local, rota en ese orden sin
  repetir hasta dar la vuelta y es el mismo todo el día, aunque se recargue (`disfrazDelDia`, función pura de la
  fecha). Mientras el catálogo no traiga ninguna familia de juegos, el diario lo deja sin disfraz.
- **Sin disfraz**: Isaac como está dibujado.
- **Cualquiera de los 12**, a mano, con o sin cortinilla en el catálogo. Manda sobre el diario.

El clic ya no cambia el disfraz: es solo para el baile. Con 11 clics seguidos baila con lo que traiga puesto: brinca,
gira y suelta confeti, pero sin el afro. Sin disfraz, baila con el afro como siempre. Sin catálogo (y en diario), Isaac
se ve como siempre.

### El ropero

Para elegir hay una pestaña «Ropero» junto a Isaac. Sale al pasar el ratón por él y, en el teléfono, unos segundos
después de tocarlo (no hay hover). La pestaña abre un panel con «Diario», «Sin disfraz» y los 12, cada uno con su
dibujito; los que ya tienen cortinilla en el catálogo llevan una nota. Un clic derecho sobre Isaac abre el mismo panel.
La pestaña y el panel son de la página (no del lienzo), así que no suman clics al baile. Escape o un toque fuera lo
cierra, y con el panel abierto se esconden las señas de los muebles.

Isaac sigue sin seña ni mano al pasar el ratón: lo secreto es el baile; el ropero solo asoma su pestaña.

Cada dibujo mide 26x26 y lleva a Isaac en (5, 8). Se sube y se corre a la izquierda lo necesario para que Isaac quede
en los mismos píxeles, quieto, brincando o girado, y se dibuja con el mismo orden de profundidad que el mueble. Los
dibuja `arte/isaac/disfraces.py`, que escribe `../sprites/isaacDisfracesArte.ts`; ese archivo no se edita a mano.

### Enchufe del catálogo

Cuando el estudio lea su catálogo, hay que pasarle a `isaacDisfraces.setCortinillas(nombres)` (de `isaacVestido.ts`)
los nombres de los archivos de las secciones del grupo «Cortinillas» (en cualquier orden: el catálogo real no trae fechas). En las pruebas
de punta a punta (`__PIXEL_AGENTS_E2E`), `window.__isaacDisfraces.cortinillas([...])` hace lo mismo con un catálogo
de prueba; también hay `elegir(...)`, `reloj(fechaISO)` y `puesto()`.
