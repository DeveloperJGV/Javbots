# Farmacia (feature opcional)

Un cuarto en el piso 1 «Personal» (la celda de arriba a la izquierda) que enseña el botiquín de la app PharmaVibe:
una **vitrina**, tres **anaqueles** (el del dueño, el de las mascotas y el de la casa), un **mostrador** con el frasco
de caducidades, un **pastillero** de la semana, la **tablilla de compras** y el plato de medicina junto a la camita de
Rocky y Luna.

**Solo lectura.** La oficina nunca escribe en la app: las tomas se marcan en los teléfonos. Lo único que hace es subir
las compras a la Lista del HQ, y solo cuando el dueño aprieta el botón.

## Qué hace el cuarto

| Pieza                                                  | Reacciona a                                                                                             | Abre         |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | ------------ |
| Anaqueles (izquierda a derecha: dueño, mascotas, casa) | lleno, a medias o casi vacío, según lo que queda contra el aviso de la app                              | Botiquín     |
| Frasco del mostrador                                   | parpadea en rojo mientras algo caduca pronto (90 días) o ya caducó                                      | Botiquín     |
| Cruz grande                                            | prendida mientras se lee el botiquín; apagada si no hay conexión                                        | —            |
| Pastillero                                             | los 6 días pasados (azul: completos, rojo: faltó alguna) y hoy (ámbar, titila si hay una toma atrasada) | Tomas de hoy |
| Plato de mascota                                       | tiene pastillas mientras le toca una toma a Rocky o a Luna                                              | Tomas de hoy |
| Tablilla de compras                                    | una marca roja por cosa por comprar (hasta 5)                                                           | Compras      |

## El panel

- **Botiquín.** Filtros por paciente y por caducidad. Cada medicina muestra cuánto queda, con unidad y decimales
  (4.5 tabletas, nunca «4.0»), cuánto va por toma, cuántos días alcanza, sus horarios, los recordatorios que no son
  diarios (cada semana, cada mes: «toca hoy» o «la próxima el 12 dic») y la marca «personal».
- **Tomas de hoy.** Hechas (con quién la registró y a qué hora), sin marcar (atrasadas) y pendientes, con una raya de
  «ahora».
- **Compras.** Lo que se acaba, lo que caduca, lo que ya caducó y lo anotado a mano. Con el botón «Subir a la Lista
  del HQ», sin repetir lo que ya está (origen `farmacia:compras`, títulos «Comprar X»).

Además, los avisos del botiquín (tomas de hoy, caducidades, lo que se acaba) salen en «Qué viene» del HQ con el
medicamento y el paciente.

## Privacidad

Lo personal de **otro** miembro del hogar no llega nunca a la oficina, ni siquiera la caja de un `PERSONAL_BOX`:

- la fuente solo pide `households/{hogar}/…` y `households/{hogar}/private/{dueño}/…`, nunca la carpeta privada de otro
  uid, nunca la lista de `private` y nunca un collection group;
- el armado filtra otra vez por `ownerUid`: solo pasa lo `SHARED` y lo del dueño. Una visibilidad desconocida cuenta
  como personal.

Las pruebas (`test/server/farmacia.test.ts`) lo revisan en cada salida: estado, avisos al HQ, conexiones, mensajes a
la página y lo que sube a la Lista.

## De dónde lee

Nada configurado: los anaqueles quedan vacíos con el letrero «sin conectar» y la cruz apagada.

Para que la oficina arranque con los datos de ejemplo, guarda `~/.pixel-agents/farmacia.json` con
`{ "datosDeEjemplo": true }` y reiníciala. Para apagarlo, pon `false` o borra el archivo. La variable
`PIXEL_AGENTS_FARMACIA_DEMO`, si está, manda sobre el archivo (`0` lo apaga). Los datos de ejemplo se ven en el cuarto,
pero no salen en «Qué viene» ni encienden la alerta del HQ.

| Variable                     | Qué hace                                                                                                    |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `PIXEL_AGENTS_FARMACIA_DEMO` | `1` para la semilla de ejemplo (`demo/botiquin-demo.json`, datos inventados), `0` para ninguna, o una ruta. |
| `FIRESTORE_EMULATOR_HOST`    | El emulador de Firestore (`127.0.0.1:8080`). Solo se usa si además hay una de las dos siguientes.           |
| `PHARMAVIBE_HOUSEHOLD_ID`    | El hogar. Si falta y en el emulador hay uno solo, se usa ese.                                               |
| `PHARMAVIBE_OWNER_UID`       | El uid del dueño de la oficina (lo suyo personal sí sale).                                                  |
| `GCLOUD_PROJECT`             | El proyecto del emulador (por defecto `demo-pharmavibe`).                                                   |

El emulador se lee por su API REST con `fetch` (sin `firebase-admin`): solo GET de colecciones y POST `:runQuery`
para las tomas recientes. Nunca contra un proyecto real.

La semilla usa fechas relativas («@hoy 07:04», «@dia -1 08:00», «@fecha -23», «@anio 1», «@mes 0») para que el
ejemplo siempre se vea vivo.

## Arte y plano

- `arte/dibujar.py`: los muebles (PNG + manifest en `assets/furniture/`).
- `arte/plano.cjs`: el cuarto (`planos/farmacia.json`), que `features/agenda/arte/piso.cjs` pone en el piso 1.
- `arte/migrar.cjs`: pone la farmacia en un piso 1 ya guardado (`~/.pixel-agents/layout~agenda.json`). Solo pinta la
  celda si está vacía, deja copia `.antes-farmacia` y no hace nada si ya está. No se corre solo:
  `node features/farmacia/arte/migrar.cjs <layout.json>`.
- La **botarga** y los dos **peluches** del mostrador (`FARMACIA_BOTARGA`, `FARMACIA_PELUCHE_BOTARGA`,
  `FARMACIA_PELUCHE_DUENO`) no traen arte en el repo: lo lee de un directorio externo de assets
  (`externalAssetDirectories`), como el avatar. Sin ese arte no se dibujan ni estorban. Con música la botarga tarda un
  instante, sale a bailar a lo libre del cuarto y, cuando se calla, remata y se regresa a su lugar; los peluches
  brincan. `arte/botarga-migrar.cjs` las agrega a un piso 1 ya guardado (mismo trato que `migrar.cjs`, copia
  `.antes-botarga`).
