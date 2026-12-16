# HQ (feature opcional)

Un piso propio de la oficina, en el sótano (abajo de la planta baja: no cualquiera baja), con **el guía** en el centro: una figura
holográfica dentro de un tubo de energía. Un clic en el guía abre el panel del HQ. Alrededor quedan los cuartos que
el panel va a llenar por partes:

| Parte      | Dónde                                        | Qué se clica (abre el panel en su pestaña)                             |
| ---------- | -------------------------------------------- | ---------------------------------------------------------------------- |
| Lista      | Puente, consola de arriba a la izquierda     | `MANDO_CONSOLE_LISTA` y la consola grande de abajo                     |
| Qué viene  | Puente, consola y pantalla de la pared       | `MANDO_CONSOLE_QUE_VIENE` y `MANDO_WALL_SCREEN`                        |
| Proyectos  | Puente, consola, y el cuarto de la izquierda | `MANDO_CONSOLE_PROYECTOS` y `MANDO_PLAN_TABLE`                         |
| Conexiones | Puente, consola de abajo a la izquierda      | `MANDO_CONSOLE_CONEXIONES`                                             |
| Taller     | Puente, consola, y el taller de la derecha   | `MANDO_CONSOLE_TALLER`, `MANDO_SHOP_SHELF`, `MANDO_SHOP_BENCH`         |
| Agenda     | Puente, consola, y el cuarto de abajo        | `MANDO_CONSOLE_AGENDA` y `AGENDA_CONSOLE` (panel de `features/agenda`) |
| Canal      | Cuarto de abajo, a la derecha de la puerta   | `MANDO_CANAL` (viva: no está en el plano)                              |

## Cómo se prende

En este orden. Nada de esto va al repo: todo vive en `~/.pixel-agents/`.

1. **Ajustes locales:** `mando.json` → `ajustes` (nombres, calendarios, listas, carpetas de proyectos y notas, la otra
   oficina; ver «Ajustes»). Sin el archivo, todo usa sus valores de fábrica.
2. **Conexiones, vista «Encendido»:** pone las piezas en el orden en que se prenden (llaves y sesión de Google, entre
   ellas) y da el botón de lo que la oficina puede hacer sola.
3. **Candado:** en la pestaña «Qué viene» o «Canal», pon la clave de 4 a 8 números. Sin clave todo va discreto y los textos del canal no se ven.
4. **Taller:** para cargar un inventario inicial, arranca una vez con `PIXEL_AGENTS_TALLER_SEMILLA=<ruta del json>`.
5. **Agenda:** usa la misma sesión de Google y su `agenda.json`; se abre desde el HQ.
6. **Planos guardados**, solo si vienen de antes. Con la oficina cerrada y en este orden:
   - `node features/mando/arte/puente-migrar.cjs ~/.pixel-agents/layout~mando.json` (el Puente).
   - `node features/mando/arte/agenda-migrar.cjs ~/.pixel-agents/layout~agenda.json ~/.pixel-agents/layout~mando.json`
     (la Agenda, después del Puente).
   - `node features/estudio/arte/migrar.cjs ~/.pixel-agents/layout.json` (el Sótano pasa a estudio).
   - `node features/conexiones/arte/sacar-del-sotano.cjs ~/.pixel-agents/layout.json` (el rack sale del Sótano). Este
     no deja respaldo: copia el plano antes.

## La Agenda

La Agenda (`features/agenda`) se mudó al cuarto de abajo del HQ. Su panel, sus datos y `agenda.json` siguen iguales:
solo cambió desde dónde se abre. Se abre con su consola o con el botón «Agenda» del panel del HQ, que cierra el HQ y
abre el panel de la Agenda; el código no está repetido aquí. Pasaron las piezas que hacen o dicen algo: la consola
(su foco avisa si hay choques), el mapa de la semana, la lista de tareas, el reloj y el reproductor de música.
Llevan los uid de siempre y van sobre un tapete en el azul del Puente. Lo que era adorno se quedó fuera: radar,
focos, faros, consolas de los lados, globo, antena, servidor, lámpara, librero, archivero, cafetera, sillón y
plantas. La columna de la puerta queda libre.

«Qué viene» y la Agenda leen lo mismo de Google con una lectura compartida
(`features/google/server/lecturaCompartida.ts`, 20 s). «Qué viene» pide los eventos en tramos de 7 días
(`MANDO_EVENT_STRETCH_DAYS`, los mismos de la Agenda), así que el primer tramo es la misma llamada. Las tareas
usan los mismos parámetros y el mismo orden que la Agenda. «Qué viene» sigue siendo de solo lectura y no avisa
nada.

**Planos guardados.** `arte/agenda-migrar.cjs` saca la Agenda de un `layout~agenda.json` guardado: copia solo la
esquina de la Agenda y quita los muebles anclados ahí. También la pone en un `layout~mando.json`: agrega los muebles
que falten (por uid) y el tapete. Reconoce cada archivo por su tamaño, deja una copia `.antes-agenda` la primera vez,
y correrlo dos veces da lo mismo. Con la oficina cerrada:
`node features/mando/arte/agenda-migrar.cjs ~/.pixel-agents/layout~agenda.json ~/.pixel-agents/layout~mando.json`.

## El Puente

El Puente es un cuarto cuadrado del plano (`arte/plano.cjs`, 25 x 24 losetas): muros azules como el resto de la
oficina, con Proyectos a la izquierda, el Taller a la derecha (los dos con puerta al Puente) y la Agenda abajo. Se
entra por el vestíbulo, entre el Puente y la Agenda. Su piso y sus consolas los dibuja la oficina en vivo
(`webview/puente/cuadrado.ts`, con las funciones de dibujo de `puente/dibujo.ts` y la paleta «Puente» de
`webview/constants.ts`); la esquina de esa capa es la pieza `MANDO_BRIDGE` del plano. Bajo cada consola la loseta
queda vacía: no se camina por encima. Tiene:

- **El piso**: cuadrícula, el anillo alrededor del guía y el octágono de antes dibujado en el piso.
- **Dos monitores de la azotea** y **el tablero de «Qué viene»** en el muro de arriba (muebles del plano). Los
  monitores (`webview/monitorAzotea.ts`) enseñan un tramo cada uno del cielo que ya dibuja la azotea
  (`features/jardin/webview/cielo.ts`), con la misma hora de la oficina; sin partículas, con movimiento reducido o sin
  WebGL2 quedan en una imagen fija, y la luz del HQ no los pinta encima.
- **El guía en su tubo**, al centro, y la consola de cada ayudante, su casa (el que flota en la de en medio de la
  izquierda, el de ruedas en la de en medio de la derecha); el de ruedas se conecta con un cable al enchufe del piso
  cuando trabaja parado en ella. Los dos pasean por el piso (ver «Los ayudantes pasean»).
- **Seis consolas**, cada una con su dato vivo (`puente/datos.ts`): Lista (para hoy y vencidas), Qué viene (lo de
  hoy), Proyectos (con pendientes), Taller (por probar), Conexiones (rojos y amarillos) y Agenda (lo de hoy). La
  pantalla enciende un cuadrito por cosa (hasta 6) y un punto magenta si algo urge; el letrero lo dice en palabras.
  Un clic abre su pestaña; la de la Agenda abre el panel de la Agenda.
- **La consola grande** de abajo: la hora de la oficina en puntos (los dos puntos parpadean) y, con el candado
  abierto, lo que le queda. Abre la Lista.
- **La puerta del vestíbulo** con su luz y el letrero «HQ», en la cara del muro de abajo. Las columnas 10-11 de las
  filas 15-16 del vestíbulo (y el muro de arriba de ellas) quedan libres para el elevador; en las columnas 8-9 ya
  sube el mapa de la semana.

Las animaciones van a 80 ms por cuadro. Con el movimiento reducido del sistema se quedan en un cuadro; sin
partículas, el guía no suelta chispas.

Un plano guardado (`~/.pixel-agents/layout~mando.json`) no se cambia solo. Con la oficina cerrada:
`node features/mando/arte/hq-a-migrar.cjs [--ver] <ruta>/layout~mando.json`. Uno del Puente octágono (25 x 21) pasa
al Puente cuadrado; uno de antes (37 x 21) pasa primero por `puente-migrar.cjs`. Los muebles que no son de fábrica no
tienen dónde caer: no se pasan y el script dice cuáles y dónde estaban, para ponerlos con el editor. Deja el original
en `.antes-hq-a` la primera vez; correrlo dos veces da lo mismo. Con `--ver` solo dice qué haría. Si también hace
falta mudar la Agenda (`agenda-migrar.cjs`), va antes; y este, antes de cualquier migración del elevador.

Las pestañas del panel se explican abajo.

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

**El HQ no avisa** (salvo el recordatorio de Google, abajo). La consola de la Lista cuenta lo de hoy y lo vencido (al pasar el cursor, «N de hoy, M
vencidas»; el punto magenta dice que hay vencidas), sin sonido, globo ni notificación. La hora de una tarea (`h=`) se
enseña destacada, aquí y en «Qué viene». Ninguna acción del HQ escribe en un calendario.

**Recordatorio de Google.** Cada 30 días (`AVISO_GOOGLE_CADA_DIAS`, en `server/constants.ts`) el guía pregunta, con
un globo sobre él en el piso del HQ, si Google se queda conectado: «Sigue así» cuenta otros 30 días y «Desconectar»
(con una confirmación) usa la desconexión de la oficina. Se cuentan días de calendario en horario local, desde el
inicio de sesión o desde el último «Sigue así»; un inicio de sesión nuevo empieza la cuenta otra vez. Las fechas se
guardan en `~/.pixel-agents/mando-aviso-google.json`, sin nada de la cuenta. Es lo único que el HQ dice por su cuenta.
Con Google en modo «Prueba» la sesión caduca a los 7 días, así que no se llega a los 30: hace falta la aplicación
publicada.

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

**El candado «sin censura».** Por defecto todo es discreto. La primera vez se pone una clave de 4 a 8 números;
cambiarla pide la de ahora. Abierto con ella:

- Solo la página con token que lo abrió recibe los textos completos, durante 5 minutos.
- La página muestra la cuenta regresiva y «Cerrar ya».
- Se cierra solo al acabarse el tiempo, al desconectarse esa página o si el archivo de la clave se quita o se daña.

Del candado se guarda solo un hash scrypt con sal en `~/.pixel-agents/mando-candado.json`, nunca la clave, y nada de
eso va a los logs ni a los mensajes. Después de 3 intentos fallidos hay que esperar: 30 s, y luego el doble cada vez,
hasta 15 min. La cuenta vive en memoria y empieza de nuevo al reiniciar el servidor.

**El candado en el elevador.** Con clave puesta, el botón del HQ lleva un candado al lado (`webview-ui/src/floorLocks.ts`,
que alimenta `useMando.ts`): cerrado, o abierto con una luz verde mientras esta página lo tiene abierto. Solo se ve:
todavía no impide bajar. El botón dice «HQ»; con `ajustes.botonPiso: "S"` en `mando.json` dice «S», como cualquier
sótano (se lee al arrancar).

El HQ no crea, cambia ni avisa nada de otros lugares: lee con la misma sesión de Google de la oficina (o la fuente
simulada) cada 10 minutos, al abrir la pestaña o con «Actualizar». Un nombre que no existe en Google se marca en el
panel y lo demás se sigue mostrando.

## Proyectos

Los pendientes de cada proyecto y las notas de pendientes, **solo de lectura** y leídos de archivos locales, sin IA:

- **Proyectos:** en cada subcarpeta directa de las carpetas de `ajustes.proyectos` se busca `PLAN.md`,
  `docs/PLAN.md` o `ia/PLAN.md` (el primero que haya). Sus pendientes son las casillas abiertas (`- [ ]`); un plan
  sin ninguna casilla da las viñetas de primer nivel bajo encabezados como «Pendientes», «Falta», «Siguiente» o
  «Por hacer». Cada proyecto dice cuántos tiene, enseña los tres primeros (y el resto al desplegar) y cuándo cambió
  su plan; los movidos más recientemente van primero.
- **Notas:** los archivos `pendiente-*.md` de la carpeta de `ajustes.notas`, con el `description` de su frontmatter.

«Subir a la Lista» crea una tarea en la Lista con `o=proyecto:<carpeta>` u `o=cerebro:<nota>` (un espacio o un `]`
en el nombre va como `%20` o `%5D`). Antes de crear se relee la lista: si ya hay una con ese origen y título, hecha o
no, no se duplica. Se lee al arrancar la oficina, al abrir la pestaña y con «Actualizar»; nada vigila el disco. La
mesa de planos pone un alfiler en su plano por cada proyecto con pendientes.

Límites: hasta 10 carpetas raíz y 300 proyectos por raíz (las ocultas no cuentan), 512 KB por plan (uno más grande
se lee hasta ahí y se avisa) y 200 notas. Nunca se sigue un enlace simbólico ni una unión de carpetas, ni se sale de
las raíces, y nunca se escribe en un proyecto ni en una nota. El texto de los planes solo viaja a páginas con token.

## El canal de los ayudantes

Los dos ayudantes pueden mandarse mensajes por una carpeta: un JSON `{de, ts, tipo, texto}` por mensaje en
`~/.canal-pix-pixel/mensajes`. La oficina **solo la lee**: no manda, no marca leído y no escribe nada ahí.

En el piso es una mesa con los dos en holograma, en el cuarto de abajo. Se prende el que habló al último y abajo sale la
hora; al llegar un mensaje parpadea 30 segundos (o hasta que la tocas) y un sobre cruza de uno al otro. Va con la
capa del Puente (`webview/puente/canal.ts`), no en el plano: sale también en un plano guardado, siempre que ahí
haya piso. No estorba el paso. Un clic abre la pestaña «Canal», con la plática en hora de la Ciudad de México.

**Quién ve qué** (lo hace cumplir el servidor, en `server/canal.ts`; la página nunca recibe de más):

| La página                                         | Quién y cuándo | Texto |
| ------------------------------------------------- | -------------- | ----- |
| Sin token                                         | no             | no    |
| Con token, sin clave en el candado                | sí             | no    |
| Con token y el candado cerrado                    | sí             | no    |
| Candado abierto, «Ocultar textos» prendido        | sí             | no    |
| Candado abierto en esa página y «Ocultar» apagado | sí             | sí    |

«Ocultar textos» nace prendido. Apagarlo pide el candado abierto; prenderlo lo puede hacer cualquier página con token, y
se los quita a todas en el momento. Se guarda en `~/.pixel-agents/mando-canal.json`; si el archivo falta o no se
entiende, queda prendido. En el piso y en el letrero nunca sale texto, ni con el candado abierto.

**Sin clave en el candado** (nunca se puso, se quitó `mando-candado.json` o está dañado) el servidor no manda ningún
texto y rechaza apagar «Ocultar textos»; si estaba apagado, vuelve a prendido y se guarda así, de modo que al poner una
clave hay que apagarlo otra vez. El botón sale bloqueado y dice dónde poner la clave. Si el archivo se quita o se daña
con la oficina andando, todas las páginas se enteran en la siguiente lectura del canal (cada 3 segundos) o antes.

La carpeta es una sola y va escrita en el código: no hay ajuste para apuntar a otra, y `createCanal` rechaza
cualquiera que no se llame exactamente así. No sigue enlaces. Límites: los 100 mensajes más nuevos, 64 KB por archivo y
4000 letras por texto. Un archivo a medio copiar se salta y se vuelve a intentar. Sin carpeta, la mesa sale dormida.

## El ambiente de abajo

Hay una capa de sótano para los cuartos que no son el Puente (muros de concreto, luz baja y lámparas cálidas,
`webview/puente/ambiente.ts`). Con el Puente cuadrado está apagada (`AMBIENTE_BASE = false` en `webview/constants.ts`):
los muros son los azules de la oficina. Para prenderla, `true` y volver a compilar.

## Las luces

`webview/luces/` alumbra el piso que tiene el Puente, en lugar de la luz de día y noche de la oficina (los otros pisos
no cambian). Es la misma a cualquier hora; lo único que cambia con el día y la noche es la de los
monitores de la azotea. Con la oficina en edición se apaga.

| Archivo       | Qué hace                                                                                            |
| ------------- | --------------------------------------------------------------------------------------------------- |
| `animo.ts`    | Qué pasa (agentes, alerta, música) y cómo se pasa de un estado a otro, sin dibujar                  |
| `plano.ts`    | Qué es cada pixel (piso, cara de muro, roca) y por dónde van las tiras y los cables                 |
| `fuentes.ts`  | Cada luz: dónde está, de qué color y qué tan fuerte; la tabla `MUEBLES` dice qué mueble alumbra     |
| `shader.ts`   | La luz en WebGL2, sin librerías: un texel por pixel de sprite, en bandas con tramado, a 30 por seg. |
| `respaldo.ts` | La misma luz sin tarjeta de video: una fija por estado                                              |
| `piso.ts`     | El neón dibujado en el piso: tiras, octágono, anillo y datos                                        |

- **Roja:** una tarea sin hacer de un día pasado, o de hoy con su hora ya pasada. **Ámbar:** algo de hoy (tarea o
  evento con hora) desde 30 minutos antes y mientras dura (30 minutos si no dice a qué hora acaba). Sin conexión no
  hay alerta. Los tiempos están en `URGENTE_MIN`.
- **Música:** late con los golpes por minuto que reporta el reproductor (`tempo`), o a un compás fijo si no los sabe;
  entre 60 y 140 por minuto para no cansar la vista. Sigue el ritmo, no detecta el golpe exacto.
- **Efectos apagados o movimiento reducido:** las luces se quedan, quietas; la alerta se ve pero no gira.

## Los personajes

El guía y sus dos ayudantes se dibujan en vivo, cuadro por cuadro (uno cada 80 ms), desde
`webview/personajes/` y la paleta «Puente» de `webview/constants.ts`. La pieza `MANDO_GUIDE` del plano solo marca
dónde está el guía; en el Puente cada ayudante se para en su consola (`PARK`, en `webview/puente/dibujo.ts`).

- **El guía**, en su tubo y su plataforma: discreto (cian, lentes puestos), abierto (magenta, lentes abajo) y
  hablando (un momento al abrir el panel). «Abierto» sale de `mandoStore.abierto`, que sigue al candado: se prende
  cuando el candado se abre en esta página y se apaga al cerrarse.
- **Los dos ayudantes**, uno por máquina: el alto que flota (`MANDO_HELPER_A`) y el bajito con ruedas
  (`MANDO_HELPER_B`). Cada uno está _trabajando_, _esperando_ o _avisando_. El de esta oficina sigue a sus agentes:
  avisa si alguno espera permiso o si la Lista tiene tareas vencidas, trabaja si hay agentes activos y espera si no.
  El de la otra máquina sigue al tablero de conexiones: trabaja si la otra oficina contesta, avisa si no responde
  o hay algo que revisar y espera si no está configurada (`webview/otraOficinaAyudante.ts`, que llama a
  `setHelperState` de `webview/personajes/estados.ts`). Antes de la primera revisión dice «sin conexión». Al pasar el mouse dicen su estado; un
  clic abre el panel.
  Como la página solo dibuja agentes en la planta baja, el HQ los sigue con los mismos mensajes del servidor
  (`webview/personajes/agentesOficina.ts`, alimentado desde `useMando`).
- **Javbots y Javbits**: un Javbot por agente activo de esta oficina (hasta 4), con su Javbit, la chispa, cuando ese
  agente tiene sub-agentes.
- **El reloj de puntos** (`webview/personajes/reloj.ts`): la hora real con la letra de 3x5, en el reloj de pared del
  piso.

### Los ayudantes pasean

Los dos ayudantes caminan libres por el HQ y por la azotea (`webview/personajes/paseo.ts`), por las mismas losetas que
el dueño y las mascotas (en el Puente, el plano ya deja vacío lo que está pintado: consolas y tubo).

- **En el HQ** su consola es su casa: se quedan en ella un rato, salen a dar unas vueltas con paradas y regresan.
  **Cuando tienen algo que avisar corren a su consola de inmediato** y ahí se quedan mientras dure el aviso (la falla
  de su máquina que cuenta «Las dos máquinas», un permiso pendiente, tareas vencidas).
- **Un piso a la vez.** Cada uno sube a la azotea en su turno de cada hora (`AYUDANTES_TURNO_AZOTEA`: el que flota de
  :15 a :30, el de ruedas de :45 a :00, por el reloj de la computadora); el resto del tiempo anda en el HQ. Con algo
  que avisar se queda (o baja) al HQ. Como lo decide el reloj, dos páginas en pisos distintos nunca lo ven doble.
  Sin azotea en el edificio, nunca sube.
- **Llegan y se van por el elevador**: al acabar su turno caminan a la puerta del elevador, lo llaman, entran y
  las puertas se cierran; la pantallita marca el piso al que van. En el otro piso llegan adentro, se abren las
  puertas y salen. Viajan solos y a la vista; sin la pieza del elevador, se desvanecen como antes.
- **Al andar**, el que flota sube y baja más, ladea la cabeza y deja una estela; el de ruedas gira las ruedas, mira
  hacia donde va y sus Javbots lo siguen por detrás.
- **En la azotea** cada uno tiene su rincón (`AYUDANTES_RINCON`): el que flota, la percha (`AZOTEA_PERCHA`); el de
  ruedas, la estación de carga (`AZOTEA_ESTACION`). Dan sus vueltas y regresan a descansar ahí. Si el plano no tiene las
  dos piezas, solo pasean.
- **En la azotea** son de visita: al pasar el cursor solo dicen su nombre, y un clic no abre el panel del HQ (no se
  salta el candado del elevador). Les saca un **globito** unos segundos (`webview/personajes/globo.ts`,
  `GLOBO_SEG`): «Tengo algo pendiente» si tienen un aviso, sin decir qué es, o «Todo en orden». Funciona también
  mientras uno con aviso camina a la salida para bajar a su consola; a uno en movimiento se le atina con su caja y
  `VISITA_MARGEN` pixeles alrededor.
- Con el movimiento reducido del sistema se quedan quietos.

Para ajustar a ojo, al final de `webview/constants.ts`: `AYUDANTES_TURNO_AZOTEA`, `PASEO_VELOCIDAD`, `PASEO_PRISA`,
`PASEO_EN_CASA_SEC`, `PASEO_PARADAS`, `PASEO_PAUSA_SEC`, `PASEO_ALCANCE` y `PASEO_DESVANECER_SEC`.

## Taller

El Taller es un cuarto con puerta, a la derecha del Puente. Su banco tiene los aparatos por probar (hasta 4) y el
estante los demás (hasta 9), cada uno con el ícono de su tipo; un clic en un aparato abre su ficha.

El inventario de aparatos (computadoras, placas, teléfonos, audio, red, capturadoras, cámaras, sensores y otros), en
`~/.pixel-agents/taller.json`:

```json
{
  "version": 1,
  "aparatos": [
    {
      "id": "placa-chica",
      "nombre": "Placa chica",
      "tipo": "placa",
      "estado": "por-probar",
      "donde": "Cajón 2",
      "notas": "Le falta la fuente.",
      "foto": "placa-chica.jpg",
      "ideas": [{ "id": "i1", "texto": "Servidor de casa" }]
    }
  ]
}
```

- La pestaña busca en nombre, tipo, notas e ideas (sin acentos ni mayúsculas) y filtra por tipo y estado. Cada
  aparato tiene su página con sus ideas; se agregan, cambian y quitan aparatos, ideas y fotos desde el panel.
- «Convertir en tarea» sube una idea a la Lista con `o=taller:<id>`; si ya hay una con ese origen y título, no se
  duplica.
- Las fotos viven en `~/.pixel-agents/taller/fotos/<id>.<jpg|png|webp>` (hasta 5 MB, se revisa que de verdad sean
  imágenes) y solo se sirven con el token de la oficina. Sin foto, el aparato se ve con el dibujo de su tipo.
- El banco del cuarto pone los aparatos por probar y el estante el resto, los que quepan; un clic en uno abre su
  página.
- Si `taller.json` no existe o es de otra función (no tiene `aparatos`), el Taller usa `taller-hq.json` y no toca el otro.
- Se escribe de golpe (archivo temporal y renombrar). Un archivo dañado no se toca y el panel lo dice; uno con una
  `version` más nueva solo se lee. Las claves que la oficina no conoce se conservan.
- Para cargar un inventario inicial, arranca la oficina con `PIXEL_AGENTS_TALLER_SEMILLA=<ruta del json>`: agrega
  los aparatos cuyo id no esté y copia sus fotos de la subcarpeta `fotos/` junto al json. Arrancar otra vez no
  duplica.

## Archivos

- `arte/armar.py`: dibuja los muebles del piso (paleta arriba del archivo) en `assets/furniture/`.
  `python features/mando/arte/armar.py [muestra.png]`.
- `arte/personajes.mjs`: escribe el PNG del guía para el catálogo (un cuadro quieto del dibujo vivo) y, si se pide,
  una hoja ampliada con todos los estados. `node features/mando/arte/personajes.mjs [hoja.png]`.
- `arte/iconos.py`: dibuja un ícono de 8x8 por tipo de aparato en `webview/tallerIconos.ts` (sus colores están
  en `webview/constants.ts`). `python features/mando/arte/iconos.py [muestra.png]`.
- `arte/plano.cjs`: arma el plano del piso en `planos/piso.json`. `node features/mando/arte/plano.cjs`.
- `arte/hq-a-migrar.cjs`: pasa un `layout~mando.json` guardado al Puente cuadrado (ver «El Puente»).
- `arte/puente-migrar.cjs`: pasa uno de antes del Puente octágono (37 x 21) al octágono; `hq-a-migrar.cjs` lo usa.
- `arte/antes/piso-octagono-25x21.json`: el plano del Puente octágono, para que las migraciones lo reconozcan.
- `arte/agenda-migrar.cjs`: muda la Agenda en planos guardados de los dos pisos (ver «La Agenda»).
- `core/`: la marca, las repeticiones, duplicados y la fusión de cambios; puro y sin dependencias.
- `server/`: declara el piso (`mando`, nivel 2, botón «HQ»), sincroniza la lista (`mandoLista.ts`) con el cliente
  real (`tasksGoogle.ts`) o el simulado (`tasksSimulado.ts`) y guarda la caché (`mandoArchivo.ts`). «Qué viene»
  lee en `queViene.ts` (con `lecturaGoogle.ts`, solo GET) y lo arma en `core/queViene.ts`. Los proyectos se leen
  en `proyectos.ts`, y sus pendientes se sacan del texto en `core/proyectos.ts`. El taller se guarda en `taller.ts` (búsqueda y reparto
  en el cuarto en `core/taller.ts`). El candado vive en `candado.ts`.
- `webview/`: el panel, su store, qué abre cada pieza, el tablero vivo (`mandoFurniture.ts`) y los personajes
  (`personajes/`). La barra del candado está en `CandadoBarra.tsx`; la pestaña «Conexiones» viene de
  `features/conexiones`.

## Ajustes (`~/.pixel-agents/mando.json`)

Nunca va al repo. Los `ajustes` solo se leen; la caché de la lista se escribe aparte, sin tocar lo demás. Sin archivo, todo usa sus valores de fábrica.

```json
{ "version": 1, "ajustes": { "guia": "Mando" } }
```

| Llave                  | Qué es                                                                               | De fábrica     |
| ---------------------- | ------------------------------------------------------------------------------------ | -------------- |
| `ajustes.guia`         | Nombre del guía: título del panel y letrero al pasar el mouse (máx. 40 caracteres).  | `Mando`        |
| `ajustes.ayudantes`    | Nombres de los ayudantes (`a`, `b`, máx. 40) y cuál es el de esta máquina (`local`). | genéricos      |
| `ajustes.calendarios`  | Calendarios de Google que lee «Qué viene», por nombre.                               | ninguno        |
| `ajustes.listas`       | Listas de Google Tasks que lee «Qué viene», por nombre (además de la del HQ).        | ninguna        |
| `ajustes.diasQueViene` | Días que muestra «Qué viene», hoy incluido (1 a 60).                                 | `14`           |
| `ajustes.proyectos`    | Carpetas donde viven los proyectos (una ruta o una lista; `~` es la de inicio).      | ninguna        |
| `ajustes.notas`        | Carpeta de las notas `pendiente-*.md`.                                               | ninguna        |
| `ajustes.estaOficina`  | Nombre de esta oficina en el tablero de conexiones.                                  | `Esta oficina` |
| `ajustes.otraOficina`  | La otra oficina: `nombre`, `host` y `puerto` (ver `features/conexiones`).            | ninguna        |
| `ajustes.arranque`     | `"manual"`: la oficina se abre a mano a propósito.                                   | ninguno        |
