# Las mascotas que suben y bajan

En un edificio con pisos, las mascotas del edificio van al piso que la página muestra: suben y bajan por el
elevador junto con el dueño de la oficina ([`office/owner`](../owner/README.md)) y en cada piso caminan libres
como siempre (`engine/petEntity.ts`, sin cambios en su forma de pasear).

## De dónde salen

- Las mascotas del edificio son las que están puestas en el plano de la **planta baja** (`layout.pets`).
- En cualquier otro piso, el servidor las manda en `layoutLoaded.visitingPets` (`server/src/visitingPets.ts`).
  La página las suma como **visitantes** (`Pet.visitor`): caminan, se dibujan, reciben clic y llevan su luz de
  noche, pero **nunca se guardan** en el plano de ese piso ni salen marcadas en la barra de mascotas del editor.
- Si el piso ya tiene una mascota propia con el mismo id, se queda la suya (no hay gemelas).
- En VS Code, o en un edificio sin pisos, todo queda como antes: las mascotas simplemente están.

## Cómo llegan

Al abrir la página (`OfficeState.petsArrive`, una vez por página):

1. Con elevador, llegan adentro de la cabina junto al dueño y salen una por una cuando él ya salió. Sin elevador,
   esperan fuera de vista junto a la puerta (`ownerExitTile`) y aparecen con un desvanecido corto.
2. Si el dueño está en el piso, van trotando hacia él un rato; si no, caminan unas losetas hacia adentro.
3. Después pasean como siempre, y a veces siguen al dueño igual que siguen a un agente.

## Cómo se van

Al cambiar de piso, el elevador espera al dueño **y** a las mascotas (`owner/wireOwner.ts`):

1. Corren al elevador (más aprisa que al pasear).
2. La que llega a la puerta se queda mirando hacia el elevador hasta que el dueño entra.
3. Entran a la cabina detrás de él (sin elevador, se desvanecen). Las puertas no se cierran hasta que entra la
   última; si tardan, la página cambia de todos modos, igual que con el dueño.

## Para ajustar a ojo

Al final de `webview-ui/src/constants.ts`:

| Constante                                              | Qué cambia                                                         |
| ------------------------------------------------------ | ------------------------------------------------------------------ |
| `PET_ARRIVE_FIRST_DELAY_SEC`, `PET_ARRIVE_STAGGER_SEC` | Cuándo sale la primera después del dueño y cuánto entre una y otra |
| `PET_TRIP_FADE_SEC`                                    | Duración del desvanecido en la puerta                              |
| `PET_GREET_FOLLOW_SEC`                                 | Cuánto rato van tras el dueño al llegar                            |
| `PET_ENTER_MIN_TILES`, `PET_ENTER_MAX_TILES`           | Cuánto caminan hacia adentro cuando no está el dueño               |
| `PET_HURRY_MULT`, `PET_LEAVE_MAX_SEC`                  | Qué tan aprisa y cuánto tiempo corren al elevador al irse          |
| `PET_DOOR_WAIT_MAX_SEC`                                | Cuánto esperan en la puerta al dueño como máximo                   |

## Pruebas

`webview-ui/test/petTrips.test.ts` (página), `server/__tests__/visitingPets.test.ts` y el caso de visitantes en
`server/__tests__/floors.test.ts` (servidor).
