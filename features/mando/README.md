# HQ (feature opcional)

Un piso propio de la oficina, arriba del piso Personal y abajo de la azotea, con **el guía** en el centro: una figura
holográfica dentro de un tubo de energía. Un clic en el guía abre el panel del HQ. Alrededor quedan los cuartos que
el panel va a llenar por partes:

| Parte     | Dónde                            | Pieza principal (abre el panel en su pestaña)           |
| --------- | -------------------------------- | ------------------------------------------------------- |
| Lista     | junto al guía, a la derecha      | `MANDO_LIST_PODIUM` (atril)                             |
| Qué viene | pared de la sala, a la izquierda | `MANDO_UPCOMING_BOARD` (tablero)                        |
| Proyectos | cuarto de la izquierda           | `MANDO_PLAN_TABLE` (mesa de planos)                     |
| Taller    | cuarto de la derecha             | `MANDO_WORKBENCH` (banco de trabajo)                    |
| Agenda    | cuarto de abajo, vacío por ahora | mide lo mismo que el cuarto de agenda del piso Personal |

Las pestañas **Lista** y **Qué viene** ya funcionan (ver abajo); las demás solo dicen qué van a tener.

## La Lista

Vive en una lista de Google Tasks llamada exactamente `Mando` (si no existe, se crea). Cada tarea lleva en la última
línea de sus notas una marca `[mando:v1 id=… n=… o=… r=… h=…]`: su serie, su vuelta, de dónde viene, cada cuánto se
repite y la hora (solo se muestra, no crea eventos). Una tarea escrita a mano en Google se adopta como `o=suelta n=1`.

- Se lee al abrir la pestaña, después de cada cambio y cada 3 minutos.
- Antes de escribir se vuelve a leer la tarea; si cambió en Google, **gana Google** y el panel avisa.
- Al palomear una tarea que se repite se crea la siguiente vuelta (`n+1`, fecha + repetición; si ya pasó, la primera
  desde hoy). Si dos lados la crean a la vez, queda la de `taskId` menor y la otra se borra.
- **Aclaración al contrato (§5):** si la tarea se palomea en otro lado (la app de Google Tasks, el teléfono) y nadie
  creó `id#(n+1)`, la oficina la crea al sincronizar, con la misma regla: antes vuelve a leer la lista y, si ya
  existe esa vuelta, no crea. Solo lo hace si el palomeo es nuevo para la oficina (no había visto esa versión de la
  tarea), si es la vuelta más alta de su serie y si se palomeó en los últimos 30 días. Una vuelta siguiente que se
  borró a mano no se vuelve a crear.
- `mando.json` guarda solo una caché (`lista`, `tareas`); si está roto o es de una versión mayor, no se reescribe.

El cliente de Google es el de la oficina (`features/google`, permiso de Tasks). Sin sesión, el panel lo dice y deja
un enlace para conectar. Para probar sin cuenta hay un **Google simulado**: arranca la oficina con
`PIXEL_AGENTS_MANDO_SIMULADO=1` (en memoria) o `PIXEL_AGENTS_MANDO_SIMULADO=/ruta/cuenta.json` (en un archivo, que
se puede editar para fingir cambios de afuera). Sin esa variable se usa siempre el Google real.

## Qué viene

Una sola línea de tiempo, **solo de lectura**, de los próximos días (hoy, mañana, esta semana, después). Junta:

- los eventos de los calendarios y las tareas pendientes de las listas de Google que se nombran en
  `ajustes.calendarios` y `ajustes.listas` (por nombre, sin distinguir mayúsculas);
- las tareas con fecha de la Lista del HQ;
- los avisos del Frasco que no se han visto.

Cada renglón lleva su hora digital, de dónde viene (con su color, el mismo que en el tablero) y el título. El
tablero de la pared muestra hoy y los cuatro días siguientes: una pastilla por cosa, del color de su origen.

**El Frasco es discreto.** Un evento con la propiedad privada `javbotsFrasco` y cualquier aviso del Frasco se ven
solo como «Hay algo» y cuándo. El servidor corta el título, las notas y el lugar antes de mandar nada a la página.
Un aviso del Frasco no tiene hora de evento: se muestra el día y la hora en que llegó, o hoy si llegó antes.

El HQ no crea, cambia ni avisa nada de otros lugares: lee con la misma sesión de Google de la oficina (o la fuente
simulada) cada 10 minutos, al abrir la pestaña o con «Actualizar». Un nombre que no existe en Google se marca en el
panel y lo demás se sigue mostrando.

## Archivos

- `arte/armar.py`: dibuja los muebles del piso (paleta arriba del archivo) en `assets/furniture/`.
  `python features/mando/arte/armar.py [muestra.png]`.
- `arte/plano.cjs`: arma el plano del piso en `planos/piso.json`. `node features/mando/arte/plano.cjs`.
- `core/`: la marca, las repeticiones, duplicados y la fusión de cambios; puro y sin dependencias.
- `server/`: declara el piso (`mando`, nivel 2, botón «HQ»), sincroniza la lista (`mandoLista.ts`) con el cliente
  real (`tasksGoogle.ts`) o el simulado (`tasksSimulado.ts`) y guarda la caché (`mandoArchivo.ts`). «Qué viene»
  lee en `queViene.ts` (con `lecturaGoogle.ts`, solo GET) y lo arma en `core/queViene.ts`.
- `webview/`: el panel, su store, qué abre cada pieza y el tablero vivo (`mandoFurniture.ts`).

## Ajustes (`~/.pixel-agents/mando.json`)

Nunca va al repo. Los `ajustes` solo se leen; la caché de la lista se escribe aparte, sin tocar lo demás. Sin archivo, todo usa sus valores de fábrica.

```json
{ "version": 1, "ajustes": { "guia": "Mando" } }
```

| Llave                  | Qué es                                                                              | De fábrica |
| ---------------------- | ----------------------------------------------------------------------------------- | ---------- |
| `ajustes.guia`         | Nombre del guía: título del panel y letrero al pasar el mouse (máx. 40 caracteres). | `Mando`    |
| `ajustes.calendarios`  | Calendarios de Google que lee «Qué viene», por nombre.                              | ninguno    |
| `ajustes.listas`       | Listas de Google Tasks que lee «Qué viene», por nombre (además de la del HQ).       | ninguna    |
| `ajustes.diasQueViene` | Días que muestra «Qué viene», hoy incluido (1 a 60).                                | `14`       |
