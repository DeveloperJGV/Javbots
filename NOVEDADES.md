# Novedades

Lo nuevo de Javbots, lo más reciente arriba. El historial del proyecto original
(Pixel Agents) está en [CHANGELOG.md](CHANGELOG.md).

## 17 de diciembre de 2026

- **Isaac ya sabe disfrazarse, y tú eliges.** Hay 12 disfraces, uno por familia de cortinillas. Junto a Isaac sale una
  pestaña «Ropero» (al pasar el ratón, o al tocarlo en el teléfono; también con clic derecho) con «Diario», «Sin
  disfraz» y los 12, y lo que elijas se queda guardado. En «Diario» se pone un disfraz de juegos distinto cada día
  (Mordor, Guerra, Fortnite, DBD, SNAP y Arcadia, los que ya estén en el catálogo de videos), que cambia a medianoche; mientras
  no haya ninguno en el catálogo, Isaac se ve como siempre. El clic en Isaac sigue siendo solo para el baile: con los
  11 clics seguidos baila con lo que traiga puesto.
- **El catálogo de videos, dentro del Estudio.** El panel del Estudio tiene una pestaña nueva, **Catálogo**, la primera:
  cuadrícula con miniatura, nombre y duración, por sección. Un clic reproduce el video ahí mismo y Esc regresa a donde
  estabas. Se abre desde el rótulo y la pantalla de edición. Lee el `catalogo.json` de la carpeta `terminados` de
  `estudio.json` (ver `features/estudio/README.md`).

## 16 de diciembre de 2026

- **Sin clave no se ven los textos del canal.** Mientras el candado del HQ no tenga clave, «Ocultar textos» queda
  bloqueado y prendido, y solo se ve quién habló y a qué hora. La clave se pone en la misma pestaña «Canal». Si la clave
  se quita o su archivo se daña, los textos se ocultan en todas las páginas.
- **Humo y Estrellas, en la azotea.** El lounge ya tiene su letrero de neón sobre el pretil, que prende de noche, y una
  sala con sofá, mesa de centro, pufs y lámpara de lava. Sale humo del cenicero, y también cuando tu personaje descansa
  en el camastro o la hamaca. El pasillo sigue libre y cada cosa conserva su función.
- **La bitácora en la barda.** El tendedero cuelga tus últimas 4 postales y la repisa, tus frasquitos (flores y tabaco).
  Al tocarlos se abre la lista, con filtro por categoría, ficha y lo del mes. Solo lee el respaldo de la app en
  `~/.pixel-agents/humo/` (el formato está en `features/humo/README.md`); sin él, todo aparece vacío.
- **El cielo del mes.** El telescopio dibuja una constelación con una estrella por registro, los foquitos prenden según
  los del mes, y con 5 estrellas pasa una fugaz
  (si el panel está abierto, espera a que lo cierres).
- **Rincones en la azotea.** Los dos ayudantes tienen su percha y su estación de carga para cuando suben, y los perritos,
  sus camas y su casita.
- **Tu personaje ya se sienta.** Se le bloqueaba el asiento y nunca llegaba a los sillones al tomar un descanso.

## 15 de diciembre de 2026

- **El guía ya no cierra la boca antes de tiempo.** Canta el renglón completo, abre la boca según las vocales, sostiene
  las notas largas y se mece con el ritmo.
- **La letra ya no retrocede.** Si la carátula llegaba tarde, la página regresaba unos segundos la canción hasta el
  siguiente aviso de Spotify.
- **El canal de los dos ayudantes, en el HQ.** En el cuarto de abajo hay una mesa nueva con los dos en holograma: se
  prende el que habló al último, con la hora, y parpadea cuando llega un mensaje. Al tocarla se abre la plática, solo para
  leer. Los textos nacen ocultos: para verlos hay que abrir el candado y apagar «Ocultar textos». Tu plano no cambia.
- **La sala de GitHub encuentra la sesión en la Mac.** Si no hay `sala-github.json` ni sesión normal de `gh`, usa la de
  `~/.config/gh-personal`. Nunca adivina la carpeta de otra cuenta.
- **Los avisos grandes de Claude ya llegan.** La oficina rechazaba los de más de 64 KB (una captura, una salida larga)
  y perdía ese evento; ahora acepta hasta 16 MB.
- **El Taller del HQ ya no comparte archivo.** Si `taller.json` es de otra función, guarda en `taller-hq.json`. Si ya
  tenías ahí tus aparatos, se queda igual.
- **Las medicinas de ejemplo ya no avisan en el HQ.** Con la Farmacia en datos de ejemplo, sus tomas inventadas ponían
  el cuarto del guía en ámbar. Se siguen viendo en la Farmacia; las de verdad sí avisan.
- **Decks de Speed Duel.** Un deck con `"format": "speed"` usa sus reglas (Main de 20 a 30, Extra hasta 5, sin lista de
  prohibidas) y lo dice en su caja. Es el mismo archivo de la app de cartas.
- **En Windows, la consola del servidor ya no se confunde con la oficina.** Lleva su propio icono, una terminal, y en la
  barra de tareas se llama «Javbots servidor». La ventana de la oficina conserva el monitor con carita.
- **En la Mac, la oficina abre en su propia ventana**, sin pestañas ni barra de direcciones, igual que en Windows.
- **En la Mac, `scripts/mac/oficina.sh actualizar`** trae lo último de GitHub, compila y reinicia. Si la nueva no compila
  o no arranca, vuelve a abrir la de antes. Al abrir la oficina, un aviso dice si le faltan cambios.

## 12 de diciembre de 2026

- **Las ventanas del HQ ahora son monitores de la azotea.** Como es un sótano, en lugar de cielo de mentiras hay dos
  pantallas, «CAM 1» (el lado de la antena) y «CAM 2» (el de la luna), con marco, barrido suave y su punto de «en
  vivo». Enseñan el mismo cielo de la azotea: de día, al atardecer y de noche. Alumbran un poco, azul de día y menos de
  noche. Sin efectos, con movimiento reducido o sin WebGL2 quedan en una imagen fija. Tu plano no cambia.
- **La letra sale de la boca del guía.** En el HQ, el globito de la canción ya no flota sobre la rocola: aparece junto
  a la cara del guía, con el piquito apuntando a su boca, y lo sigue al mover la vista o hacer zoom. Si el guía queda
  fuera de la vista, se pone chico arriba al centro.
- **La rocola es opcional en cada piso.** En Ajustes, en la parte de música, hay una casilla por cada piso que la
  tiene; también se quita con un clic en ella y «Quitar de este piso». El HQ empieza sin rocola. Tu plano no cambia: al
  marcarla de nuevo regresa a su lugar.
- **El guía del HQ recuerda que Google sigue conectado.** Cada 30 días, con el HQ a la vista, sale un globo sobre él
  con la fecha desde la que está conectado y dos botones: «Sigue así» (vuelve a preguntar en 30 días) y «Desconectar»
  (pide confirmar). Si la oficina estaba cerrada ese día, sale la siguiente vez que se abra; sin Google conectado no
  sale nunca.
- **La azotea de noche tiene luz propia.** Guirnaldas foco por foco, faroles, invernadero, biodomo y biorreactor
  alumbran el pasto con su color, bajo una luz de luna fría.
- **Más cielo:** varias capas de estrellas, dos constelaciones, luna con halo y nubes delgadas.
- **Fogata con humo y chispas**, una hamaca y faroles nuevos. El tinaco echa vapor y hay luciérnagas entre las plantas.
- **De día** pasan sombras de nubes, mariposas y polen; el atardecer es cálido y el amanecer, frío.
- **Con música**, las guirnaldas laten al compás y se tiñen de morado.
- **Menos llena y en un solo nivel:** todo es pasto, con el jardín a la izquierda y el lugar para estar a la derecha.

## 11 de diciembre de 2026

- **El HQ tiene luz propia.** Es un sótano, así que ya no sigue al reloj: se ve igual de bien a las tres de la tarde
  que a medianoche. El tubo del guía late despacio y baña de azul el piso y los muros del Puente, cada consola y
  pantalla pone la suya y hay neón en la orilla de los pisos: azul en el Puente y el vestíbulo, violeta en Proyectos,
  ámbar en el Taller y verde agua en la Agenda.
- **Las luces dicen qué pasa.** Con agentes trabajando, las consolas brillan más y mandan datos por el piso hasta el
  tubo; en calma, el cuarto respira lento.
- **Luz de aviso.** Si algo de la Lista ya venció, el neón del Puente se pone rojo y un faro da vueltas; si algo de hoy
  está por empezar o en curso, es ámbar. Se quita sola al palomearlo, moverlo de día o cuando pasa.
- **Con música, el Puente late al compás** y su neón se pone morado; del tubo sale una onda con cada golpe.
- **El guía canta.** Cuando la canción trae la letra con tiempos, abre la boca mientras suena cada renglón y se calla
  en los solos. No sigue cada palabra: solo parece que canta. Si la canción es
  instrumental o no hay letra que seguir, silba: boca chiquita y una nota que sale flotando.

- **Hay un elevador de verdad en cada piso.** El mismo en los cuatro: marco gris, dos puertas y una pantallita
  ámbar arriba. Está arriba a la izquierda en la planta baja, en Personal y en la azotea, y en el vestíbulo del HQ.
- **Al cambiar de piso, el dueño camina al elevador**, las puertas se abren, entra, se cierran y la pantallita cuenta
  los pisos que va pasando, con su flechita. En el piso nuevo llega adentro, se abren las puertas y sale caminando.
- **Las mascotas se suben con él**: lo siguen adentro, viajan juntos y salen detrás de él.
- **Los ayudantes del HQ también lo usan**: cuando suben a la azotea o bajan a su consola, toman el elevador solos y
  a la vista, en lugar de desvanecerse.
- **El panel de pisos baja a media altura**, a la izquierda, y cabe en ventanas chicas.
- Para que cupiera: en la planta baja se quitó el estante de holocrones de la esquina; en Personal la cruz, el
  botiquín y la vitrina se recorrieron; en la azotea el invernadero bajó una fila.

- **La azotea se reacomodó para caminar.** Creció dos filas y la cruza un pasillo de losetas de lado a lado. El
  jardín quedó en tres hileras ordenadas, con un camino entre pieza y pieza; el Pomodoro es ahora una plaza al centro,
  con la palmera y el helecho a la entrada, y el lounge centra sus camastros, foquitos y sillas. Son las mismas
  piezas y cada una se abre igual que antes.
- **El HQ tiene un Puente cuadrado.** Muros azules como el resto de la oficina, el guía al centro con sus seis
  consolas alrededor y la hora abajo; el octágono y el anillo quedan dibujados en el piso.
- **El Taller es un cuarto propio**, con puerta, a la derecha del Puente; su banco y su estante enseñan los aparatos y
  cada uno abre su ficha como antes. Proyectos queda a la izquierda y la Agenda abajo, con su consola y la rocola.
- **Se entra por un vestíbulo**, entre el Puente y la Agenda, con su puerta y un letrero «HQ». Los ayudantes tienen
  más piso para pasear.
- **En la azotea, un clic a un ayudante le saca un globito**: «Tengo algo pendiente» si tiene un aviso (sin decir
  qué es ni abrir el panel) o «Todo en orden». También mientras baja corriendo a su consola.
- **Los ayudantes del HQ pasean.** Ya no se quedan parados: salen de su consola, dan unas vueltas por el piso con
  paradas y regresan. El que flota sube y baja más y deja una estela; el de ruedas gira las ruedas y sus Javbots lo
  siguen.
- **Con algo que avisar, corren a su consola.** Si su máquina falla o hay un aviso, el ayudante deja el paseo, corre a
  su lugar y ahí lo señala hasta que se resuelve.
- **También suben a la azotea.** Cada uno sube un rato cada hora (el que flota de :15 a :30, el de ruedas de :45 a
  :00), así que nunca está en dos pisos a la vez y el HQ nunca se queda solo. Toman el elevador; con algo que
  avisar, bajan.

## 10 de diciembre de 2026

- **Isaac regresa a su cuarto.** El estudio de video se queda como está y el muñeco vuelve a su lugar, en medio.
- **Y vuelve a bailar.** Once clics seguidos y se pone su afro rosa y sus lentes, con confeti y musiquita.
- **El HQ está en el sótano.** En el elevador es el botón «HQ», abajo de la planta baja, con roca alrededor. Un
  candadito avisa que lo «sin censura» está cerrado; al cuarto se entra igual.
- **Un sótano que se siente sótano.** Cada ayudante se para en su consola, y los cuartos de abajo tienen muros de
  concreto, luz baja y lámparas cálidas.
- **La falla la señala quien la tiene.** En «Las dos máquinas», si algo no enlaza, apunta el ayudante de la
  computadora que falló.
- **Farmacia en el piso 1.** Un cuarto con el botiquín: anaqueles que enseñan cuánto queda, las tomas de hoy y la
  lista de compras, y sus avisos en el HQ. Puede enseñar datos de ejemplo; sin conexión, los anaqueles quedan vacíos
  con su letrero «sin conectar».
- **Media pastilla se lee «½».** La letra pixel de la oficina ya tiene un «½» claro.
- **Las mascotas suben y bajan contigo.** En un edificio con pisos, las mascotas de la planta baja van al piso que
  estás viendo: salen del elevador una por una, poco después de tu personaje, van a saludarlo y luego pasean libres
  como siempre. Al cambiar de piso corren al elevador, esperan en la puerta y se van contigo. En los otros pisos son
  visitas: no se guardan en el plano de ese piso.

## 6 de diciembre de 2026

- **Spotify clavado ya no se come las llamadas.** Cuando Spotify repite la misma canción sin avanzar (a veces clavada
  en el final por minutos), la oficina espacia sus preguntas (2 s, 5 s y luego el ritmo de pausa) en lugar de
  preguntar cada segundo, y tras unos segundos deja de darla por viva en las pantallas.
- **Por qué no hay letra.** `/api/music/now` trae un motivo corto en español: sin letra para esta canción, Spotify no
  avanza, Spotify no contesta, pausa por tope de llamadas hasta tal hora, nada sonando. Sale también en Ajustes →
  Música, y lo que es culpa de Spotify en el renglón de Conexiones.
- **Bitácora de la música.** `~/.pixel-agents/musica-bitacora.log` guarda los cambios de canción, el ritmo y por qué,
  los 429 y el tope de la hora (sin tokens, con tamaño acotado).
- **Una segunda cuenta de Spotify, solo para ver.** En Ajustes → Música, «Conectar otra cuenta»: la oficina le
  pregunta solo cuando la cuenta principal está en pausa o trabada, sigue a la que de verdad suena y no le manda
  nada. Las dos gastan del mismo tope de 600 por hora.
- **La letra en español.** Las pantallas reciben la traducción junto con la letra, renglón por renglón (una consulta
  por canción, guardada en disco; si la letra ya está en español no se traduce).

## 5 de diciembre de 2026

- **Las dos máquinas de un vistazo.** En el HQ, la pestaña Conexiones empieza con las dos computadoras frente a frente
  y un cable por cada forma de estar enlazadas: corren paquetes cuando está bien, parpadea cuando falla y se parte
  cuando está cortado. Arriba dice «Todo conectado» o qué falta, y tocar un cable abre su guía.
- **La otra oficina contesta aunque solo escuche en su máquina.** Si no hay camino directo, se le pregunta por SSH,
  sin abrir ningún puerto.
- **herdr ya no sale ámbar sin motivo.** Se revisa cada sentido por separado y, si herdr dice que falla, se prueba el
  enlace de verdad antes de creerle.

## 4 de diciembre de 2026

- **Encendido revisa la otra máquina de verdad.** En Conexiones, la vista «Encendido» trae cuatro renglones nuevos,
  en el orden en que se prenden: Tailscale en las dos, SSH hacia la otra, herdr enlazando las dos (agregada,
  activada aquí y allá, y el servidor de aquí levantado desde el escritorio) y el teclado compartido (Deskflow). Cada
  uno dice qué falta con el dato concreto (por ejemplo, «Deskflow busca 192.168.x.x y esa dirección ya no contesta»)
  y los pasos para arreglarlo, con los comandos listos para copiar. Las revisiones solo leen.

## 3 de diciembre de 2026

- **Spotify se consulta solo cuando hace falta.** Con la extensión de Spotify reportando, la oficina no le pregunta
  nada a la API web; sin ella, pregunta justo al terminar cada canción (cada 10 s como mucho), rápido unos segundos
  después de un botón, cada 15 s en pausa, y nunca más de 600 veces por hora. Si Spotify pide esperar, espera
  completo. En Conexiones, la fila «Spotify Web API» lleva un semáforo con lo que va de la hora y una barrita, y la
  extensión acepta un volumen exacto.

## 2 de diciembre de 2026

- **El HQ enseña lo de hoy sin avisar.** La consola de la Lista dice al pasar el cursor cuántas tareas son de hoy y
  cuántas van vencidas, y la hora de una tarea sale destacada en la Lista y en «Qué viene». Sin sonidos ni
  notificaciones: cada aviso lo da su propia app.
- **El Puente es el de la maqueta.** El HQ tiene ahora el octágono con estrellas afuera, las ventanas, la pantalla de
  la pared, el tubo del guía y seis consolas que enseñan su dato en vivo (Lista, Qué viene, Proyectos, Taller,
  Conexiones y Agenda) y abren su pestaña. La consola grande de abajo da la hora y, con el candado abierto, lo que le
  queda. El taller vive a la derecha del Puente, con estante, banco y lámpara, y sus aparatos se siguen clicando.
- **El Sótano ahora es un estudio de video.** Tiene un rótulo de neón con el nombre que quieras, una pantalla de
  edición con las etapas, una cámara que cuenta las grabaciones sin usar, un micrófono con las preguntas abiertas y
  un aro de luz que se prende cuando hay trabajo. Todo sale de un proyecto de videos de tu computadora, que pones en
  `estudio.json`. El panel «Estudio» lista los videos por etapa, y las preguntas y el plan se pueden subir a la Lista
  del HQ. El muñeco que bailaba y el cuadro del niño llorando se retiraron. En Conexiones hay una fila nueva, «Carpeta del estudio».
- **La Agenda se mudó al HQ.** Ahora es el cuarto de abajo del Puente, con su consola, el mapa de la semana, la
  lista de tareas, el reloj y la rockola; lo que era adorno se quedó fuera. El panel es el mismo y también se abre
  con el botón «Agenda» del panel del HQ. El piso Personal queda con cinco cuartos. «Qué viene» y la Agenda
  comparten lo que leen de Google, y en Conexiones la guía de la Agenda manda a su cuarto nuevo.
- **El Puente.** La sala del centro del HQ ahora es octagonal, con piso y muros azul noche y dos ventanas al espacio
  cuyo cielo sigue el día y la noche, con estrellas que se mueven despacio. Las plantas salieron; el tablero, la
  consola, el rack, el atril, el reloj y el guía se acomodaron sin perder su clic.
- **Conexiones y candado en el HQ.** La pestaña «Conexiones» y la consola del piso muestran todo lo que la oficina
  necesita: un semáforo revisado de verdad, la hora de la revisión, «Revisar ahora» y una guía paso a paso para cada
  pieza. También traen la vista «Encendido» y los botones de esta oficina y la otra. El rack sale del Sótano. Lo
  discreto de «Qué viene» se ve completo 5 minutos con una clave de números, solo en la página que lo abrió.
- **Personajes del HQ.** El guía ya vive en su tubo de luz, con tres caras: discreto, abierto y hablando. A sus lados
  hay dos ayudantes, uno por máquina, que dicen si están trabajando, esperando o avisando. El de esta oficina lleva un
  Javbot por agente activo. En la pared, un reloj de puntos da la hora.
- **El Taller del HQ.** Una pestaña con el inventario de aparatos: busca por nombre, tipo, notas o ideas, filtra
  por tipo y estado, y cada aparato tiene su página con foto o dibujo, notas e ideas. Una idea se convierte en tarea
  de la Lista sin duplicarse, y el banco y el estante del cuarto muestran los aparatos; un clic abre el suyo.
- **«Proyectos» en el HQ.** La pestaña lee, sin escribir nada, los pendientes de los planes de cada proyecto y las
  notas de pendientes de las carpetas que se nombran en los ajustes. Cada pendiente se puede subir a la Lista con un
  botón, sin duplicarlo. La mesa de planos pone un alfiler por cada proyecto con pendientes.
- **El elevador dice «HQ».** El botón del piso HQ ya no dice «2»: dice «HQ», igual que el letrero de arriba y la
  ayuda («Ir a HQ»). Un piso puede declarar el texto de su botón.
- **Tareas repetidas palomeadas en el teléfono.** Si una tarea de la Lista que se repite se palomea desde la app de
  Google Tasks, la oficina crea su siguiente vuelta al leer la lista, sin duplicados.
- **«Qué viene» en el HQ.** La pestaña junta, solo para leer, lo de los próximos días: calendarios y listas que se
  nombran en los ajustes, las tareas con fecha de la Lista y los avisos del Frasco (estos solo como «Hay algo»). El
  tablero de la pared muestra hoy y los cuatro días siguientes con una pastilla de color por cosa.
- **El quiosco de Ofertas se mudó al Directorio.** Ahora está en la pared de atrás, junto al mostrador del buscador; se
  abre igual, con un clic.
- **Piso HQ.** Un piso nuevo arriba del Personal, con un guía holográfico en un tubo de energía al centro. Alrededor,
  la Lista, Qué viene, Proyectos, el Taller y un cuarto para la Agenda; un clic en el guía abre el panel del HQ.
- **Lista del HQ.** La pestaña Lista ya funciona sobre una lista de Google Tasks llamada «Mando»: pendientes por
  vencidas, hoy, después y sin fecha, hechas plegadas, y crear, editar, palomear y borrar. Las tareas pueden llevar
  hora y repetirse; al palomear una que se repite aparece su siguiente vuelta, sin duplicados aunque se palomee en dos
  lados a la vez. Si algo cambió en Google, gana Google y el panel avisa.
- **Frasco de citas.** Un cuarto nuevo en el piso Personal, abajo de la Sala Xbox: una sala acogedora con sofá para
  dos, lámpara cálida, tapete vino y una mesita con vela. En el centro, un **frasco de papelitos** que se ve lleno, a la
  mitad o vacío según las ideas que tiene, y que brilla suave cuando toca cita. En la pared, un **corcho de recuerdos**
  con polaroids de las citas hechas y un **calendario digital** de cuenta atrás (días para la próxima cita y para la
  próxima fecha importante). Con un clic se abre su panel: ideas (editar, archivar, decidir las dudosas y **Sacar
  papelito** al azar), citas de propuesta a calificada con estrellas, fechas importantes, el corcho con fotos y los
  avisos del día. Una cita aprobada se puede poner en el calendario compartido, siempre enseñando antes el texto exacto
  y solo con un «sí». Los datos se quedan en la compu.
- **La agenda** soltó su frasco y su tablero de polaroids de adorno: ahora viven, con función, en el cuarto nuevo.
- **Colección: repisa de Atari 8-bit.** Las computadoras Atari de 8 bits (400, 800, XL y XE) ya tienen su repisa entre
  las clásicas, con el color de sus cartuchos; sus juegos se muestran sueltos si no se anota otra cosa.

## 1 de diciembre de 2026

- **La azotea, con ambiente de «Humo y Estrellas».** El jardín de la azotea se aligeró (sin barandal y con menos
  muebles, para caminar y sentarse) y ganó un rincón para ver el cielo:
  - un cielo detrás del pretil que sigue el día y la noche de la oficina: azul con nubes que pasan despacio de día;
    de noche, estrellas que respiran lento, luna, ventanas prendidas en los edificios, la lucecita de la antena y, de
    vez en cuando, una estrella fugaz;
  - el tinaco negro asomado sobre el pretil;
  - dos guirnaldas de foquitos que se prenden de noche, con mesitas de farolito;
  - sillas plegables de terraza (son asientos), unas mirando al cielo, además de los camastros.
    La pantalla de control, el cobertizo, el rincón del Pomodoro y el reproductor siguen en su lugar.
- **La azotea, en dos lados.** El jardín (laboratorio, huerto, cobertizo y pantalla de control) quedó a la izquierda
  y «Humo y Estrellas» (pérgola, tinaco, reproductor, camastros, foquitos y sillas) a la derecha, con losetas de ladrillo;
  en medio, el rincón del Pomodoro con suelo claro, como frontera.
- **Medallas de valor en la Colección.** Cada juego que tienes con un valor anotado en la app del celular lleva su
  medalla arriba a la derecha, igual que en la app:
  - bronce (desde 50 USD) es una moneda; plata (100) una medalla con listón; oro (250) una estrella; diamante (1000)
    una gema;
  - la pieza se enmarca con su metal y de vez en cuando le sale un destello;
  - si el precio es de un anuncio, la medalla va hueca, punteada y «sin confirmar».
- **Marcas de rareza.** Trébol para los juegos raros (con destellos si son muy raros); listón, listón con banda o
  corona para consolas y accesorios especiales, limitados o escasos.
- **La ficha enseña todo lo que guarda la app.** De dónde sale el valor (con enlace), por qué es raro y sus fuentes,
  el año en que salió, qué trae la copia y dónde se compró.
- **Tus juegos más valiosos.** Un botón «Más valiosos» en la cabecera de la Colección abre el cajón: cuántas medallas
  tienes de cada metal y tus diez piezas de más valor, cada una con su medalla; un clic en una fila abre su ficha.
  También hay un cuadro en la pared de la Sala Xbox que abre ese mismo cajón.
- **Cada pieza cuenta una vez.** La oficina ya no escribe «cuántos iguales»: el ×N cuenta entradas, como la app. Un
  script que corres tú (con la oficina cerrada) separa las entradas viejas con `count` en piezas sueltas y copia la
  portada a cada copia, con respaldo antes.
- **Nada se pierde.** Al guardar desde la oficina, los campos de la app quedan como estaban, en el mismo orden.
- **El librero y los cómics se mudan al Directorio.** En el piso Personal, el librero y el estante de cómics y manga
  pasan del cuarto Cerebro al del Directorio: juntos contra la pared de arriba, bajo el tablero. Se siguen abriendo
  con un clic. Cerebro queda más despejado.
- **Platícale a la playlist.** En la Playlist del día ahora le escribes a la lista y te contesta: «rock en español
  para manejar de noche, que vaya subiendo, nada de baladas», y luego «quítale lo lento y que dure media hora más».
  Los mensajes pueden ser largos (hasta 2000 caracteres) y la plática se queda mientras armas esa lista.
- **Con Claude, si lo tienes.** Si en la computadora está Claude Code con tu suscripción, contesta Claude (Sonnet, o
  Haiku si lo eliges): arma la lista con canciones reales y la oficina las busca en Spotify. Corre sin herramientas,
  en una carpeta vacía y sin guardar nada. Sin Claude Code contestan las reglas de siempre, ahora con 500 caracteres,
  y el panel avisa cuando las usó.
- **Canción por canción.** Cada canción trae **Quitar** (solo de esta lista), **Cambiar** (otra parecida en su lugar),
  **Más así** (unas parecidas justo después) y **Esta no** (al bote, para ninguna lista). **Rehacer todo** arma otra lista con lo que ya platicaron.
- **Se acuerda de tus gustos** cuando los dices para siempre: «nunca me pongas reggaetón», «me encanta Caifanes».
  Entran a cada lista nueva; en el panel los ves y borras cada uno. «Nada de reggaetón» a secas vale solo para esa
  lista.
- **Conoce tu música.** La plática ya ve tu Spotify: lo que más escuchas, tus listas y tus canciones. «Rock como el
  que me gusta» o «esas covers» ya quieren decir lo tuyo, no rock de todo un poco, y nada de pop infantil si no lo
  pides. Si pides «de lo mío», escoge de tus propias canciones; si nombras algo como «anime», primero mira tu lista de
  anime.
- **Mientras piensa** gira un vinilo en pixel con sus notitas, la prensa de la sala parpadea y puedes detenerlo.
- **Sala Xbox en el piso Personal.** Un cuarto nuevo de videojuegos a la derecha de Freelance, con el look
  «Medianoche 360»: noche verde, una pantalla grande en la pared con pestañas lima, naranja y azul y una tarjeta de
  jugador, una tira de luz verde en la base de la pared y el suelo que recibe la luz de la pantalla. De noche, la
  pantalla, el stand y la tira alumbran en lima.
- **Stand de prueba de consola.** Como en las tiendas: una tele en su poste, la consola en un mueble de exhibición
  blanco con su franja de luz y el control amarrado.
- **La Colección se mudó.** Sus repisas, ahora de plástico blanco con luz verde, viven en la Sala Xbox (son dos y
  las dos abren la Colección). En la Planta baja, donde estaba el estante, quedó una planta grande junto a la tele.
- **Lo repetido se agrupa.** Si una consola tiene varios accesorios de la misma familia (controles, Kinect,
  guitarras…), la repisa enseña el más reciente con un «×N»; al abrirlo salen todos, cada uno con su dibujo y su
  ficha. Los conteos siguen contando cada pieza.
- **Dibujos nuevos:** la Xbox One de primera generación, el Kinect de Xbox One, el Kinect de Xbox 360 y el control
  Arctic Camo.

## 28 de noviembre de 2026

- **Consolas y accesorios en la Colección.** Cada repisa enseña primero sus aparatos, dibujados en pixel art: la
  consola gris de 8 bits, la de 16 bits, la pistola de luz, el tapete de botones, la bazuca, guitarras, batería,
  teclado, micrófonos y controles. Se agregan a mano con «+ Aparato», con cuántos tienes (cuatro micrófonos son una
  pieza «×4»), si funciona o tiene la carcasa rota, su modelo y notas.
- **Con vida.** Al pasar el cursor, a la pistola le pasa un pato frente al cañón y cae al disparar, la batería golpea
  sus tambores, el tapete enciende sus botones, la guitarra vibra y el micrófono suena. La ficha de la batería tiene
  «¡Redoble!» (suena si el sonido de la oficina está prendido).
- **Lo que anota la app del celular se respeta.** La edición, lo que costó y lo que vale se ven en la ficha; las
  fotos de consolas de Wikimedia Commons (con su licencia y autor) y las portadas de LaunchBox y Wikipedia ya no se
  pierden al guardar en la oficina.

## 24 de noviembre de 2026

- **El librero y el estante de cómics ya tienen lugar.** En el piso Personal, en el cuarto Cerebro: el librero junto a
  la puerta de arriba y los cómics al fondo. Un plano que ya guardaste no cambia: ahí se ponen con el editor.
- **Freelance, más ordenado.** Se fueron el bote, las cajas y los cables sueltos.

## 23 de noviembre de 2026

- **Librero.** Un mueble nuevo abre tu colección de libros, hermana de la de juegos: repisas por género (o por autor,
  editorial o saga) con cada libro de lomo, dibujado por código (pasta dura con sus franjas, pasta blanda, digital),
  y las sagas juntas con su placa. Al abrir uno sale de la repisa y se abre: ex libris, a quién se lo prestaste y
  desde cuándo, cómo va, su saga con los números que faltan, y notas.
- **Agregar rápido, con o sin ISBN.** Solo el título es obligatorio. Con el ISBN, «Buscar datos» le pregunta a Open
  Library el título, autor, editorial, año y páginas, y te lo enseña antes de pasarlo a la ficha; «Pasar y guardar»
  hace las dos cosas (sirve con un lector de código de barras). Enter guarda y deja lo que se repite; si es una saga,
  deja también autor y editorial y sube el número.
- **Portadas de Open Library**, sin llave: por el ISBN se pone la de esa edición; sin ISBN se buscan por título y
  autor y tú eliges. Nunca se pone una dudosa sola, y puedes subir la tuya.
- **«Se busca», buscador y «¿Qué leo ahora?».** Lo que te falta queda como hueco con su precio; el buscador ilumina
  un autor, una saga o una editorial en todas las repisas; y «¿Qué leo ahora?» propone seguir uno empezado, el que
  sigue de una saga o uno que lleva tiempo esperando, por largo y género (los prestados no cuentan).
- **Cómics y manga.** Otro estante, hermano del librero, donde la serie es la unidad: anotas «tengo del 1 al 12» de
  27 y los que faltan salen como huecos en la repisa, tu «se busca». Cada serie se abre como tarjeta con todos sus
  números para palomear los que llegan y hasta dónde vas leyendo. «Buscar datos» llena autores, tomos y año de un
  manga desde AniList (y de un cómic desde Open Library), y las portadas se eligen o se suben.
- **Rueda de volumen.** Si usas el programa aparte "Rueda de volumen" (Windows: las teclas de volumen y la rueda
  del ratón siguen a la música de Spotify aunque suene en otro aparato), la oficina lo enseña y lo maneja. En el menú
  del reproductor sale un amplificador en pixel art cuya perilla gira con el volumen, con su display digital y un
  cable que va a la bocina o a la computadora según a dónde va la rueda, y por qué. Se prende, se apaga, se pausa y
  se configura (paso, aviso en pantalla, arrancar con Windows, nombre de la computadora) desde ahí o desde
  Ajustes → Música → Opciones de la rueda. Donde no está, no aparece.
- **Arreglado:** Ajustes ya no se sale de la pantalla en ventanas bajitas; ahora se desplaza.

## 16 de noviembre de 2026

- **Portadas en la colección de juegos.** «Portadas → Buscar las que faltan» trae la portada de cada juego de
  libretro-thumbnails y, con tu llave gratuita, de IGDB. En la repisa salen en pixel art con el marco de su consola y
  en la ficha completas. Si hay duda eliges tú entre varias, o subes una imagen; una portada tuya nunca se cambia
  sola. Las imágenes se guardan solo en tu computadora.
- **Cada juego como lo tienes: con caja o suelto.** Un interruptor de un clic en la ficha, y «Todos con caja / Todos
  sueltos» por repisa. Los sueltos se dibujan como el cartucho de su consola (NES, SNES, N64, Game Boy, GBA, Genesis,
  DS, 3DS, Switch…) con la portada en la etiqueta.
- **Ofertas por grupos y con «dónde buscó».** Las vigilancias salen agrupadas (Bocinas, Receptor, Red…), cada grupo
  plegable, en el orden que quieras y con lo mejor del grupo arriba; el panel sugiere el grupo y tú lo aceptas con un
  clic. Cada vigilancia dice en qué tiendas buscó y qué contestó cada una (lo tiene, no lo tiene con ese nombre, no
  contestó, bloqueó, apagada, falta la llave), con su liga para abrirla tú; «Ninguna tienda lo tiene» ahora explica
  por qué. Las tiendas cuyo `robots.txt` no permite leer su búsqueda quedan solo como liga.
- **Arreglado en Ofertas:** las marcas con guion (TP-Link, Audio-Technica) y los productos que dicen «Compatible
  con…» ya se encuentran; un accesorio que nombra dos veces el producto se sigue descartando. La ayuda del vigía de
  consola (`--help`) ya no toca los datos.
- **Ofertas: leer con el navegador.** Nuevo en Ajustes y apagado de fábrica: la oficina puede leer Amazon y otras
  tiendas con Edge (o Chrome) sin ventana, con un perfil aparte sin tus sesiones, una página a la vez y espaciada. Si
  la tienda pide captcha o iniciar sesión, se marca «bloqueó» y no se insiste. «Dónde buscó» dice qué tiendas se
  leyeron «con el navegador», y las que no permiten programas en su robots.txt lo dicen en su línea.

## 15 de noviembre de 2026

- **Accesos.** Una mesa de cartógrafo junto a la tele abre páginas propias que corren en la computadora (un mapa, un
  tablero): dice si están prendidas, las prende si la lista explica cómo y las abre en una pestaña nueva. La vela de
  la mesa se prende mientras una página contesta. La lista se escribe a mano en `~/.pixel-agents/accesos.json`.
- **Freelance.** El escritorio del cuarto hacker abre un panel verde sobre negro: tu oferta, lo que buscas y un agente
  de Claude Code que lee anuncios públicos y deja trabajos calificados con pago, fecha y cliente; marcas **Postulé** o
  **Descartado**. El agente solo lee: no se registra ni manda propuestas. El mapa de clientes prende un punto por cada
  trabajo pendiente.
- **Buscar abre a Claude aunque herdr no lo deje arrancar.** Si `herdr agent start` se niega (pasa en Windows con Git
  Bash), la oficina escribe Claude en la pestaña nueva con el encargo y el modelo; si nada funciona, cierra esa
  pestaña en vez de dejarla vacía. Vale para Freelance y para el Directorio.
- **Freelance busca más que programación.** La oferta dice desde dónde trabajas, el agente arma varias búsquedas
  (también automatización con IA y agentes, consultoría y capacitación) y entrega ligas listas de Upwork, Workana y
  Freelancer.com para que las abras tú; lo dudoso sale en amarillo, nada con menos de 60 sale como recomendado y la
  nota de la búsqueda se ve arriba de los resultados.
- **La colección de juegos tiene repisa para 42 consolas**, del Atari 2600 al Switch 2, con las portátiles (Game Boy,
  DS, 3DS, PSP, Vita…) y la PC; cada una en su época y por año, con su color y su caja o cartucho. El riel muestra las
  que tienen juegos («+ Otra consola» abre las demás) y el formulario las agrupa por época.

## 14 de noviembre de 2026

- **Colección de juegos.** Un estante junto a la tele del tiempo libre abre tu colección en repisas por consola, de
  NES a Series X, con cajas y cartuchos dibujados por código. Se llena a mano (rápido para meter muchos seguidos),
  cada juego se abre como estuche con su ficha, los huecos **"se busca"** llevan el precio que viste, el buscador
  ilumina una serie en todas las repisas y **"¿Qué jugamos hoy?"** propone tres según quiénes juegan y cuánto tiempo hay.

## 13 de noviembre de 2026

- **Playlist por descripción.** En la prensa de vinilos ahora lo primero es "Dime qué quieres": escribes algo como
  "rock en español de los 90 para manejar de noche", escoges cuánto dura y la oficina busca en Spotify y la arma (por
  reglas: entiende géneros, décadas, artistas, duración, "solo lo mío" y "para descubrir"), y te dice de dónde salió.
- **Mis listas.** Todas las playlists que hizo la oficina en un solo lugar: tócalas, cámbiales el nombre, quita o
  busca y agrega canciones, o mejóralas ("más canciones", "cambia las del bote", "otra tirada", "más para descubrir"
  o lo que escribas), siempre viendo antes qué cambia. Se borran en dos pasos.
- **Ofertas: ¿es oferta de verdad?** Cada producto dice **Buen precio**, **Precio normal**, **Caro** o **Todavía no
  sé**, con el porqué ("el más bajo en 34 días", "18 % abajo del precio típico entre tiendas"), resalta **la mejor**
  opción (la más barata que vende la tienda misma), muestra el mínimo y el máximo que ha visto la oficina, los meses
  sin intereses cuando la tienda los dice, y ligas a Keepa y al comparador de Profeco. Puedes anotar "Lo he visto en
  $…" para que cuente en el veredicto. Al vaciar el cuadro de búsqueda se borra la búsqueda anterior.
- **Ofertas: asistente opcional.** Si tienes Claude Code, cada producto trae "Investigar precio (asistente)" y "Buscar
  similares (asistente)": busca a mano en la web (cerca de un minuto), te da el precio típico con sus ligas, que
  cuenta en el veredicto marcado "(asistente)", o productos parecidos con "Buscar en tiendas" y "Vigilar". Usa tu
  suscripción, nunca una llave de pago, y se apaga en Ajustes.
- **Un clic, un mueble.** Agenda, Directorio, Pomodoro, Jardín y GitHub se abren solo desde su mueble principal; lo
  demás queda de adorno (se sigue moviendo igual). El mostrador del Directorio ya enseña la manita.
- **Letrero al pasar el mouse.** Todo mueble que abre algo dice qué abre en un cuadrito junto al cursor.
- **Música: los botones confirman.** "Anterior" ya obedece en Spotify de la PC (antes no hacía nada), y cada botón
  de reproducción espera a que Spotify conteste: si no pudo, las otras pantallas reciben el motivo en vez de un "listo".
- **Decks de Yu-Gi-Oh!** Una repisa en Becarios guarda tus decks como cajas en fila con perspectiva; la escogida sale
  al frente con su portada y el fondo toma su color. Ábrela para ver la lista por grupos y cada carta en grande; arma,
  edita, importa y exporta (`.ydk` y `ydke://`), o deja que «Escoge uno» decida.
- **El dueño hace gestos.** Si su `manifest.json` trae `emotes`, saluda al llegar y cuando le das clic, festeja
  cuando un agente termina, baila en la fiesta y de vez en cuando hace algo por su cuenta. Además ya no se queda
  parado detrás de la placa del elevador. Formato en `docs/agregar-pixeles.md`.
- **La sala de GitHub ya no falla en silencio.** Cada oficina puede usar su propia cuenta de `gh` (las demás, la de
  `~/.pixel-agents/sala-github.json` o la normal de `gh`). Al arrancar revisa una vez que cada cuenta tenga sesión; si
  no, sale un solo aviso en la oficina con el comando exacto para arreglarlo, y se quita solo cuando la sesión vuelve,
  sin reiniciar.
- **La oficina funciona igual abierta desde el Dock.** Ya no depende del PATH de la terminal: encuentra `gh`, `node`
  y los demás programas aunque se abra desde el Dock o después de reiniciar la Mac.
- **Un agente que ya terminó se va de su silla.** Si una sesión se cierra sin avisar (por ejemplo una corrida con
  `claude -p`), su personaje se va en unos segundos, nunca sale como "atorado" y no regresa al reiniciar la oficina.

## 12 de noviembre de 2026

- **Agenda: plan del día.** La oficina acomoda tus tareas pendientes en tus huecos libres, en ratos de 30 minutos:
  "Plan de hoy" con hora, duración y porqué, tope diario para no abrumar, la semana repartida y lo que no cupo.
  Botones Hecho, Hoy no y cuánto tarda; resumen de la mañana como aviso de escritorio. Las cosas chicas van juntas en
  "Pendientes rápidos" y los cuidados del jardín en una "Ronda de plantas". Todo por reglas, sin escribir nada en tu
  Google. Las horas se escriben en 24 h.
- **Ofertas: buscador y vigía de precios.** Escribe un producto y la oficina lo busca al momento en Elektra, Costco,
  Cyberpuerta, El Palacio de Hierro, Office Depot y Promodescuentos, con el mismo producto agrupado entre tiendas y
  el más barato primero; las tiendas que no se pueden leer salen como liga a su búsqueda. Con **Vigilar** lo revisa
  sola cada 45 minutos (más seguido en modo Buen Fin), guarda el historial y avisa cuando llega a tu precio, baja de
  golpe o marca su mínimo. El quiosco de ofertas se prende cuando hay un aviso. Amazon y Walmart vienen apagadas
  (sus sitios no permiten lectura automática) y se prenden en Ajustes. El mismo vigía puede correr como programa de
  consola en una máquina siempre prendida.
- **Playlist del día.** Un clic en la prensa de vinilos de la sala de música abre un panel para armar una lista con
  botones: de dónde (lo que más escuchas, tus me gusta, tus listas, artistas), década, duración y si lleva algo para
  descubrir; hay recetas de un clic que se pueden editar. Ves la vista previa, pides otra tirada o mandas canciones
  al bote de "esta no", y la creas en tu Spotify. Después la guardas en la repisa o la borras; la oficina nunca borra
  sola y solo toca las listas que ella hizo. Pide permisos nuevos: hay que volver a conectar Spotify.
- **El dueño de la oficina.** Si una carpeta de pixeles trae `assets/avatar/` (hoja + `manifest.json`), ese personaje
  anda por el piso que estás viendo: entra por el elevador, pasea y descansa, camina al mueble cuyo panel abres y
  cambia de piso contigo. No es un agente. Se apaga en Ajustes → "Mi personaje en la oficina". Formato en
  `docs/agregar-pixeles.md`.

## 11 de noviembre de 2026

- **El panel del jardín, pensado para muchas plantas.** Las fichas se abren y se cierran: cerrada enseña la foto, el
  nombre, la especie y el lugar; abierta, la nota completa y todas las fotos. Un clic en una foto la abre en grande,
  con su fecha y con anterior y siguiente. Arriba hay un buscador (nombre, especie, lugar y notas, sin importar
  acentos) y un botón por lugar con cuántas plantas tiene. Al editar, la ficha se vuelve el formulario, con la nota
  más alta y su contador de letras, y el nombre, la especie y el lugar aceptan hasta 200 letras.
- **"Hoy en el jardín" dice la verdad.** Si ninguna planta tiene cuidados programados lo dice (antes salía "Nada
  pendiente hoy.") y lleva a la sección de plantas; si solo les faltan a algunas, dice a cuántas.
- **Inventario por categoría.** Los insumos salen agrupados y en orden alfabético, lo que está en cero dice "se
  acabó", el mínimo solo se enseña cuando existe y quitar un insumo pide confirmar.
- **Arreglos del jardín.** Con dos plantas de nombre parecido ("Lavanda" y "Lavanda joven"), una nota o una foto del
  celular ya solo marca a la que nombra. Y la carpeta de Drive se lee completa aunque tenga más de 200 archivos.
- **Ninguna foto del jardín se borra.** En la foto en grande hay un botón "Quitar foto" (pide confirmar). La foto
  que se quita, las de una planta que se borra y las que se descartan de "Del celular" se guardan en la carpeta
  "Ya no están". Las fotos de una planta ahora se llaman con su fecha y el nombre de la planta.
- **Un cuidado nuevo ya no nace atrasado.** Antes, agregar "podar cada 365 días" a una planta registrada hace meses
  lo daba por vencido desde ese día y mandaba aviso. Ahora el formulario pregunta cuándo toca la primera vez (hoy, ya
  se hizo tal día, o hasta tal día) y no deja guardar sin la respuesta; tampoco acepta fechas imposibles. La revisión
  antes de guardar dice el primer aviso de cada cuidado ("Primer aviso de podar: 15 feb 2027"), y si cambias ese día, el evento
  y la tarea se mueven en vez de duplicarse.

## 10 de noviembre de 2026

- **La oficina ya distingue a un agente que te espera de uno que trabaja.** Cada agente tiene un estado de atención:
  trabajando, te espera, atorado, falló o terminó. Los tres que te necesitan tienen su propio globo encima del
  personaje: un **"!" ámbar** cuando te espera (un permiso, una pregunta o un aviso en la terminal), un **reloj de
  arena** cuando se atoró (lleva 15 minutos "trabajando" sin que llegue nada) y una **"X" roja** cuando falló (el
  límite de uso o un error del API). Su letrero dice el motivo ("Te hizo una pregunta", "Atorado: sin avanzar desde
  10:42", "Se detuvo: límite de uso"), y te llega un aviso de la Mac al entrar a cualquiera de los tres (el de "te
  espera" solo si sigue esperando a los 30 segundos). Un turno que falla ya no se festeja.
- **Esc ya detiene al personaje.** Si interrumpes a un agente a media herramienta, deja de "trabajar" en la oficina.
- Los minutos para "atorado" y los avisos se cambian en `~/.pixel-agents/config.json` (`agentAttention`); los
  paquetes y las funciones pueden leer estos estados. Todo está en [docs/atencion-agentes.md](docs/atencion-agentes.md).
- Al reiniciar la oficina se instala un hook más de Claude Code, `StopFailure` (avisa cuando un turno termina por un
  error). Solo manda el código del error, nunca el texto.

## 9 de noviembre de 2026

- **La agenda ve todos tus calendarios.** "Hoy y esta semana" ya no lee solo el calendario compartido: muestra los
  eventos de todos tus calendarios de Google, cada uno con su color y su nombre, y los que solo compartes como
  libre/ocupado (como el del trabajo) salen como bloques "Ocupado". Los choques de horario se revisan entre todos.
- **Cada evento a su calendario.** Al agregar un evento escoges el calendario. Por defecto, `Concierto:` y `Salida:`
  van al compartido y lo demás a tu calendario de la casa (`casa` en `agenda.json`). Las citas que agenda el
  Directorio (`Servicio:`) también van al de la casa.

## 5 de noviembre de 2026

- **El piso Personal en cuadro.** Sus cuatro cuartos ya no van en una sola fila larga: quedan de 2×2 (agenda y
  freelance arriba, Directorio y Cerebro abajo), con puertas entre los de al lado y una puerta en la pared de en medio
  para bajar de cada cuarto al de abajo. Se ve completo sin tanto desplazarse.
- **Pantalla de perfil en el cuarto de freelance.** En la pared del cuarto de freelance (piso Personal), en lugar del
  póster del candado, hay una pantalla verde con tu tipo de personalidad, una barra por rasgo y un cursor que
  parpadea. Un clic abre el panel con los porcentajes, el rol, la estrategia y los datos curiosos. El resultado se lee
  de un archivo privado en tu carpeta de Javbots y no se sube a ningún lado; sin ese archivo la pantalla es una
  terminal vacía. Detalles en [features/perfil](features/perfil/README.md).
- **Avisos del pomodoro también en Windows.** Al terminar un bloque sale la notificación de Windows, aunque la oficina
  esté cerrada (antes solo avisaba en la Mac).

## 4 de noviembre de 2026

- **El pomodoro de la azotea ya funciona.** Un clic en el reloj de jitomate (o en el reloj de arena) del rincón de
  descanso abre el pomodoro: **Enfoque 25 min**, **Descanso 5 min** o **Descanso largo 15 min** (te lo sugiere después
  de 4 pomodoros), con **Pausar**, **Seguir** y **Parar**, y cuántos llevas hoy. Mientras corre, el jitomate de la
  pared cuenta hacia atrás (minutos arriba, segundos abajo), el letrero de **DESCANSO** solo se prende en los
  descansos y en el reloj de arena grande va cayendo la arena. El tiempo lo lleva la oficina, no la página: al
  terminar te llega un aviso de escritorio (en la Mac o en Windows) aunque la tengas cerrada, y si reinicias la oficina sigue donde iba. El
  siguiente bloque siempre lo empiezas tú.
  No depende de la azotea: sus piezas funcionan en cualquier oficina o piso donde las pongas con el editor, y el
  temporizador es uno solo para todas.
- **La oficina en su propia ventana, sin la llave a la vista.** El acceso directo Javbots abre la oficina en una
  ventana propia del navegador (Chrome o Edge en modo app): sin barra de direcciones y con su lugar en la barra de
  tareas. La llave de la oficina se quita de la dirección en cuanto carga la página y se recuerda en el navegador,
  así que ya no queda en el historial y F5 sigue funcionando.
- **La llave ya no cambia al reiniciar.** Antes, cada arranque inventaba una llave nueva y una pestaña abierta de
  antes se quedaba sin datos de GitHub, agenda, jardín, Directorio, conexiones y uso (solo seguía la música). Ahora
  la llave se guarda y es la misma en cada arranque. Si alguna vez quieres cambiarla: `pixel-agents --nueva-llave`.
- **Aviso de pestaña sin llave.** Si una pestaña no tiene la llave buena, la oficina lo dice arriba al centro en
  lugar de mostrar paneles vacíos: hay que abrirla otra vez desde el acceso directo.

## 3 de noviembre de 2026

- **Relojes digitales con la hora de verdad.** Los relojes de manecillas se cambiaron por digitales: el de pared de la
  planta baja (cyan, horas arriba y minutos abajo), el de latón del Directorio (ámbar) y el jitomate del rincón de
  descanso (pantalla roja). Marcan la hora real en formato de 24 horas, igual que el reloj del centro de mando, cuyos
  dos puntos ahora parpadean.
- **La letra en un globito, en todos los pisos.** Mientras suena una canción con letra sincronizada, la línea que se
  canta sale en un globo de diálogo encima del reproductor del piso que estás viendo, y cambia al ritmo de la canción;
  entre líneas, y si la canción es instrumental, sale una nota ♪. Si el reproductor no se ve en pantalla, un globito
  chico se queda arriba al centro. El piso Personal (en el centro de mando de la agenda) y el Roof garden (en la
  terraza, junto a la pérgola) ya tienen su propia rockola: la misma pieza de la sala de música, con su menú de
  estilos. Se apaga en **Ajustes → Globito con la letra en cada piso**.
- **Azotea con jardín.** Un piso nuevo que siempre va hasta arriba del edificio (botón **R** del elevador, "Roof garden"), aunque
  se agreguen más pisos. Su panel lleva las plantas (con fotos, notas y sus cuidados: regar, abonar, limpiar y podar,
  cada cuántos días y a qué hora avisar), los pendientes de hoy con el botón **Hecho** y el inventario del jardín. El
  siguiente cuidado se calcula desde la última vez que de verdad se hizo. Los avisos van a un calendario "Plantas" y
  a una lista de Google Tasks "Jardín", y la oficina los mantiene de acuerdo: si palomeas la tarea o marcas Hecho, se
  agenda el siguiente; si pasa el día sin hacerse, se recorre a mañana. Desde el celular basta dejar notas ("ya regué
  la monstera") y fotos en una carpeta "Jardín" de Google Drive; lo que no se entienda queda en una bandeja para
  acomodarlo con un clic. Cuando falta algo del inventario, aparece "Comprar…" en tus tareas. Una planta con el riego
  atrasado se ve sedienta.
- **Elevador nuevo, con todos los botones.** El elevador ahora es una placa de acero con remaches arriba a la
  izquierda: una pantallita de LED dice el piso donde estás (con ▲ o ▼ si estás arriba o abajo de la Planta baja) y
  abajo viene su nombre ("1 · Personal"). Los botones de piso son redondos, de dos en dos, y el tuyo se ve prendido.
  Con varias oficinas, los edificios van arriba de la pantallita, cada uno con su foquito. Debajo de una ranura viven
  los botones que antes estaban sueltos en la columna: editar la oficina, día y noche, pizarrón, captura, ver toda la
  oficina y ajustes. El acercar y alejar quedó aparte, chiquito, abajo a la derecha.
- **Pisos y elevador.** Cada oficina es un edificio con pisos: el plano de siempre es la **Planta baja**, donde viven
  los agentes, y una función o un paquete puede agregar pisos con su propio plano (sin agentes). Un **elevador** a la
  izquierda, con botones como los de uno de verdad (S, PB, 1, 2… y el nombre del piso), lleva de un piso a otro: el
  piso donde estás se ve prendido y los edificios van arriba del panel (reemplaza los botones de oficina de arriba a
  la derecha). La página pide un piso con `?piso=` y el navegador recuerda el último de cada oficina; el editor
  guarda el piso que estás viendo. Con un solo edificio y un solo piso, el elevador no sale y todo se ve como antes.
- **Javbots 2.0.** La esquina de la oficina ya dice v2.0 y, al darle clic, las novedades salen en español: varias
  oficinas con sus perfiles, paquetes privados, agentes que trabajan en su escritorio, uso de Claude, música y
  conexiones. "Ver en GitHub" lleva a esta página.
- **Paquetes privados**: una carpeta `privado/<paquete>/` (fuera de git) puede agregar oficinas, funciones, muebles y
  personajes sin tocar el motor. Un paquete también puede poner personal que camina por la oficina, actividades de
  tiempo libre (hasta una siesta: la cama se ve con alguien dormido), luces de sus muebles y su propio elenco de jefes
  y becarios. Sin paquete, Javbots se ve y funciona igual.
- La **barra de uso** muestra solo los perfiles de Claude Code de la oficina que estás viendo, el suyo primero.
- **Mac**: `scripts/mac/oficina.sh` abre y apaga la oficina, y `scripts/mac/crear-app.sh` crea la app del Dock.
- **Tablero de conexiones** en el Sótano: un rack con un foco por cada servicio de fuera con el que habla la oficina
  (Spotify, LRCLIB, GitHub, Claude, Herdr…). Verde funciona, amarillo parpadea si hay que atenderlo, rojo si falta
  la llave o conectarlo y azul si es una idea. Un clic muestra la lista: para qué sirve cada uno, cómo entra y cuándo
  se usó. Detalles en [features/conexiones](features/conexiones/README.md).
- **Un solo reproductor** en la sala de música: el tocadiscos y la rockola ahora son el mismo mueble, y un clic deja
  escoger entre tocadiscos, rockola clásica, setentera o digital (y ocultar o mostrar la columna de música).
- La sala de música se aligera: el piano, la batería, las cajas de discos y la cabina de DJ se fueron a la bodega, y
  el amplificador de Marty tomó el lugar del piano. En el mostrador hay boletos de concierto nuevos.
- **Mis próximos conciertos**: un clic en los boletos del mostrador muestra los conciertos de tu Google Calendar
  (los eventos cuyo título empieza con `Concierto:`) y cuántos días faltan. El botón **Buscar conciertos** revisa
  Ticketmaster México con tus artistas más escuchados en Spotify, y lo que encuentra se agrega al calendario con un
  clic. Detalles en [features/conciertos](features/conciertos/README.md).
- **Una sola conexión con Google** para toda la oficina: te conectas una vez y aceptas Calendar y Tasks. Detalles
  en [features/google](features/google/README.md).
- **Cuarto de agenda** (centro de mando): un clic en la consola o en sus pantallas abre **Hoy y esta semana**, con
  los eventos de un calendario compartido de Google y tus tareas de Google Tasks, por día. Se agregan escribiendo
  (con botones para `Concierto:`, `Salida:`, evento o tarea) y siempre se confirma antes de guardar; las tareas se
  marcan como hechas con un clic y los choques de horario se avisan. El mapa de la semana, la lista de tareas y el
  radar del cuarto se prenden con tu agenda. Detalles en [features/agenda](features/agenda/README.md).

## 2 de noviembre de 2026

- **Sala de música** donde estaba el laboratorio de Portal: una tienda de discos retro con neón, estantes de discos
  y casetes, cajas de discos, sillón con audífonos, batería, piano, micrófono, bocinas, tele de karaoke y una cabina
  de DJ con el tocadiscos (que se mudó de Becarios junto con el cuadro de la carátula). Con guiños: el amplificador de
  Marty en _Volver al futuro_, la radio de _Portal_ y una guitarra de _Guitar Hero_.
- **Rockola con tres estilos**: clásica de los 50, setentera y digital. Un clic en ella y escoges cómo se ve; sus
  luces corren y la digital muestra la carátula de lo que suena.
- **Bodega** en el Sótano: un clic en el estante muestra, con miniaturas, todos los muebles que no están puestos en
  la oficina (y los personajes en pausa). "Sacar" abre el editor con el mueble listo para colocarlo; lo que borras
  vuelve solo a la bodega. Detalles en [features/bodega](features/bodega/README.md).

## 30 de octubre de 2026

- **La música sin Spotify abierto en la computadora.** La oficina se puede conectar a tu cuenta de Spotify
  (Ajustes → Música → Conectar con Spotify) y así ve lo que suena en el celular o en una bocina aunque el Spotify de
  la PC esté cerrado o en pausa. Con Spotify abierto y sonando aquí, la extensión sigue mandando como antes. Los
  botones de la música, también los de otras pantallas, funcionan igual por esa vía. Hace falta una app gratuita
  en el panel de desarrollador de Spotify; cómo, en [features/musica](features/musica/README.md).

## 25 de octubre de 2026

- **Sala de GitHub**, abajo de la sala de cómputo. Cada archivero es uno de tus repos y sube de nivel con los
  commits (madera, metal y oro), junta hojas encima y prende un foco verde si hubo push esta semana. En la pared,
  tu gráfica de contribuciones y un corcho con los PRs abiertos. Al pasar el mouse sale el nombre del repo; un clic
  abre la lista con enlaces. Los datos salen de `gh`. Detalles en [features/github](features/github/README.md).
- **Fable en el uso de Claude.** La barra de abajo, el tablero de Código (ahora con tres tubos: 5 horas, semana
  y Fable) y el detalle muestran el límite semanal de Fable cuando lo hay, y Fable siempre sale en la lista por
  modelo. Como la barra de estado de Claude Code no manda ese límite, la oficina le pregunta a Claude Code su
  `/usage` al abrirse y cada 5 minutos mientras está abierta (no abre sesión ni gasta).
- **La sala de cómputo tiene más vida**: piso de madera, 6 escritorios con su juguete cada uno (Groot, cubo
  Rubik, Game Boy…), plantas, lámpara de lava, pósters y una esquina de café con máquina de snacks y tapete.
- **Botones de la música en otras pantallas.** Una pantalla de la casa ya no solo ve lo que suena: también puede
  regresar, pausar, adelantar y subir o bajar el volumen del Spotify de la PC, por el mismo puerto de pantallas.
- **Volumen y tempo**: la extensión de Spotify ahora cuenta el volumen y los pulsos por minuto de la canción (para
  que las mascotas de otra pantalla se muevan al ritmo), y manda la carátula más grande. Hay que volver a
  instalarla desde Ajustes.

## 24 de octubre de 2026

- **La música en otras pantallas.** Javbots puede compartir lo que suena (canción, posición, letra y carátula)
  con otra pantalla de la casa, como una tablet, por un puerto aparte. Viene apagado; se prende con `screenPort`
  en `music.json`. Detalles en [features/musica](features/musica/README.md#pantallas-en-la-red-opcional).
- **La letra ya no se atrasa al adelantar la canción**: la extensión de Spotify avisa en cuanto la posición
  brinca (hay que volver a instalarla desde Ajustes).
- **Los agentes se quedan quietos trabajando.** Antes caminaban a otro cuarto cada vez que cambiaban de
  herramienta (leer, editar, correr un comando), y pasaban medio turno en el pasillo. Ahora trabajan todo el
  turno en su escritorio y lo que hacen se ve ahí mismo: chispas de 88 mph al terminar un comando, confeti con
  cada commit, lágrimas si algo falla. El permiso todavía los lleva con Senku. Al terminar se quedan en su
  lugar, y a los 45 s se van a la sala de descanso (tele, puffs y Pac-Man) en vez de pasear por toda la oficina.
- **Siempre se sabe quién trabaja en qué**: encima de cada agente que trabaja sale una etiqueta chiquita con lo
  que hace y cuánto lleva ("Editando App.tsx · 3 min").
- **Uso de Claude** (opcional): una barra abajo a la izquierda con los límites del plan (5 horas y semana) y, al
  hacer clic, lo que lleva cada agente (costo estimado, tokens y contexto). Los datos salen de la barra de
  estado de Claude Code. En el detalle sale lo que lleva cada modelo (Opus, Fable…). Detalles en
  [features/usage](features/usage/README.md).
- **Código creció**: ahora ocupa lo que eran Light Labs y Senku, con 7 puestos más. Las piezas de Mega Man se
  juntaron en una esquina y Senku quedó como rincón (ahí siguen yendo a pedir permiso). En la pared hay un
  **tablero de uso** con dos tubos que se llenan (5 horas y semana) y un clic abre el detalle.
- **Sala de cómputo de becarios**: una sala nueva a la derecha, con 9 computadoras, donde trabajan los becarios.
  Becarios (los sillones) queda para su descanso y la fiesta.
- **Nombres de pestaña de herdr**: si usas [herdr](https://herdr.dev), cada personaje lleva el nombre de su
  pestaña en vez del de la carpeta. Detalles en [features/herdr](features/herdr/README.md).

## 15 de octubre de 2026

- **Seis becarios nuevos.** Chell ahora también manda a **P-body y Atlas**, los robots del cooperativo de Portal 2
  (además de Wheatley). Y hay **comodines** que le sirven a cualquier jefe: **Toad**, un **Moogle** que flota y
  aletea, un **Stormtrooper** y un **guardia del Juego del Calamar**. Salen cuando el jefe ya mandó a todos sus
  becarios propios, en vez de repetir uno, y conservan sus colores.

## 14 de octubre de 2026

- **Música de Spotify en la oficina** (opcional, con [Spicetify](https://spicetify.app)). Una columna a la
  derecha muestra la carátula, la canción, el artista y el tiempo, sin tapar nada de la oficina. En Becarios hay
  un tocadiscos que gira y suelta notitas mientras suena, y arriba un cuadro con la carátula en pixel art. Se
  instala desde Ajustes. Un clic en el tocadiscos esconde o muestra la columna. Detalles en
  [features/musica](features/musica/README.md).
- **Letras de las canciones**: karaoke en la columna (la línea que se canta, resaltada) y un globito arriba del
  tocadiscos. Salen de Spotify y, si no hay, de [LRCLIB](https://lrclib.net). Mientras se buscan, Hunter y Tango
  corren por la columna.
- **Botones de reproducción** en la columna: anterior, pausa/play y siguiente. La música viene apagada en las
  computadoras sin Spicetify (se puede prender en Ajustes).

## 12 de octubre de 2026

- **Pizarrón de actividad.** En la pared del pasillo hay un pizarrón con una rayita de color por agente, que crece
  entre más trabaja. Al darle clic, o con el botón nuevo de la columna de íconos, se abre un panel con lo que hizo
  cada agente desde que abriste la página: archivos que editó y leyó, comandos, commits, pruebas, búsquedas en
  internet, becarios que mandó y fallas. Lo que hace un becario cuenta para su jefe.

  ![El panel del pizarrón](docs/capturas/pizarron-panel.png)

- **Ícono propio.** Un monitor con carita de bot: en la pestaña del navegador (que ahora se llama "Javbots"), en el
  acceso directo y en la consola del servidor en la barra de tareas de Windows.
- **Guía para agregar pixeles** ([docs/agregar-pixeles.md](docs/agregar-pixeles.md)): muebles, animaciones, luces,
  personajes y mascotas.
- **Librerías al día** con sus arreglos de seguridad (Fastify, React, Vite, entre otras).
- **Huevo de pascua en el Sótano.** Algo le pasa a Isaac si lo molestas lo suficiente (pista: once). Baila con una
  musiquita de 8 bits propia; si dejas un archivo `webview-ui/public/privado/isaac-dance.ogg` (esa carpeta no se
  sube), suena ese en su lugar.
- **Holograma animado.** Un mueble de tipo `HOLO_BUST` (ponlo con tu propio arte en una carpeta externa de pixeles)
  parpadea como los fantasmas Jedi y de noche alumbra a su alrededor.

## 11 de octubre de 2026

- **Luz para las mascotas de noche.** Cada mascota trae una lucecita que la sigue al caminar, del color que pongas en
  su `manifest.json` (`"lightColor"`).
- **Rayo de la cápsula de Light Labs** más largo, más brillante y constante; de noche ilumina alrededor.
- **README con capturas** y créditos para cada quien.

## 7 de octubre de 2026

- **Modo fiesta.** Cada turno terminado se festeja con un brinco y confeti; si trabajaron varios y todos acaban, hay
  fiesta en la sala de becarios (con luces de disco de noche).
- **Tiempo libre.** Después de 45 segundos sin trabajo, cada agente se pone a hacer algo: tele, consola, leer,
  meditar, café, Pac-Man o ver las estrellas de noche.
- **Botones nuevos:** Captura (foto PNG de toda la oficina) y "ver toda la oficina" para que quepa en la ventana.
- **Arreglos:** becarios en segundo plano que se iban antes de tiempo, agentes fantasma y agentes que se quedaban
  sentados.

## 5 de octubre de 2026

- **Oficina grande con nueve cuartos temáticos**, uno por tarea: Código (Matrix, Tron), Archivo Jedi, Light Labs
  (Mega Man), Senku (Dr. Stone), El Anillo, Taller (Volver al Futuro, Akira, Initial D), Aperture (Portal),
  Becarios y Sótano (The Binding of Isaac).
- **Personajes propios:** 6 jefes y 9 becarios. Cada jefe manda a sus propios becarios.

## 3 de octubre de 2026

- **Primera versión de Javbots**, sobre Pixel Agents de Pablo De Lucca.
- Todo en español; estado **"pensando"** cuando le escribes a una sesión (tu mensaje nunca sale de tu computadora);
  nombres completos de las carpetas.
- **Efectos:** sombras, personajes que respiran, muebles animados, partículas y ciclo de día y noche con luces.
- **Zonas por tarea:** cada personaje camina al cuarto de lo que está haciendo.
- **Directorio** (cuarto nuevo del piso Personal): escribes qué necesitas, dónde y para cuándo, y un agente de
  Claude Code lo busca en internet con tus criterios: primero el servicio oficial o autorizado, luego negocios
  establecidos con reseñas reales, y descarta a quien no tenga negocio visible. El botón **Buscar** abre el agente en
  una pestaña de herdr con sus permisos normales; sin herdr, **Copiar encargo** da una línea para pegar en cualquier
  sesión. Los resultados llegan solos al panel, ordenados y con su porqué, con botones Contacté, Descartado y
  **Agendar** (pregunta "¿Lo agrego así?" antes de crear la cita en el calendario compartido). Los criterios se
  editan en el panel y hay juegos para técnicos, doctores y restaurantes. Detalles en
  [features/directorio](features/directorio/README.md).
- **Pisos y elevador.** Cada oficina es un edificio con pisos: el plano de siempre es la **Planta baja**, donde viven
  los agentes, y una función o un paquete puede agregar pisos con su propio plano (sin agentes). Un **elevador** a la
  izquierda, con botones como los de uno de verdad (S, PB, 1, 2… y el nombre del piso), lleva de un piso a otro: el
  piso donde estás se ve prendido y los edificios van arriba del panel (reemplaza los botones de oficina de arriba a
  la derecha). La página pide un piso con `?piso=` y el navegador recuerda el último de cada oficina; el editor
  guarda el piso que estás viendo. Con un solo edificio y un solo piso, el elevador no sale y todo se ve como antes.
- **Javbots 2.0.** La esquina de la oficina ya dice v2.0 y, al darle clic, las novedades salen en español: varias
  oficinas con sus perfiles, paquetes privados, agentes que trabajan en su escritorio, uso de Claude, música y
  conexiones. "Ver en GitHub" lleva a esta página.
- **Paquetes privados**: una carpeta `privado/<paquete>/` (fuera de git) puede agregar oficinas, funciones, muebles y
  personajes sin tocar el motor. Un paquete también puede poner personal que camina por la oficina, actividades de
  tiempo libre (hasta una siesta: la cama se ve con alguien dormido), luces de sus muebles y su propio elenco de jefes
  y becarios. Sin paquete, Javbots se ve y funciona igual.
- La **barra de uso** muestra solo los perfiles de Claude Code de la oficina que estás viendo, el suyo primero.
- **Mac**: `scripts/mac/oficina.sh` abre y apaga la oficina, y `scripts/mac/crear-app.sh` crea la app del Dock.
- **Tablero de conexiones** en el Sótano: un rack con un foco por cada servicio de fuera con el que habla la oficina
  (Spotify, LRCLIB, GitHub, Claude, Herdr…). Verde funciona, amarillo parpadea si hay que atenderlo, rojo si falta
  la llave o conectarlo y azul si es una idea. Un clic muestra la lista: para qué sirve cada uno, cómo entra y cuándo
  se usó. Detalles en [features/conexiones](features/conexiones/README.md).
- **Un solo reproductor** en la sala de música: el tocadiscos y la rockola ahora son el mismo mueble, y un clic deja
  escoger entre tocadiscos, rockola clásica, setentera o digital (y ocultar o mostrar la columna de música).
- La sala de música se aligera: el piano, la batería, las cajas de discos y la cabina de DJ se fueron a la bodega, y
  el amplificador de Marty tomó el lugar del piano. En el mostrador hay boletos de concierto nuevos.
- **Mis próximos conciertos**: un clic en los boletos del mostrador muestra los conciertos de tu Google Calendar
  (los eventos cuyo título empieza con `Concierto:`) y cuántos días faltan. El botón **Buscar conciertos** revisa
  Ticketmaster México con tus artistas más escuchados en Spotify, y lo que encuentra se agrega al calendario con un
  clic. Detalles en [features/conciertos](features/conciertos/README.md).
- **Una sola conexión con Google** para toda la oficina: te conectas una vez y aceptas Calendar y Tasks. Detalles
  en [features/google](features/google/README.md).
- **Cuarto de agenda** (centro de mando): un clic en la consola o en sus pantallas abre **Hoy y esta semana**, con
  los eventos de un calendario compartido de Google y tus tareas de Google Tasks, por día. Se agregan escribiendo
  (con botones para `Concierto:`, `Salida:`, evento o tarea) y siempre se confirma antes de guardar; las tareas se
  marcan como hechas con un clic y los choques de horario se avisan. El mapa de la semana, la lista de tareas y el
  radar del cuarto se prenden con tu agenda. Detalles en [features/agenda](features/agenda/README.md).

## 2 de noviembre de 2026

- **Sala de música** donde estaba el laboratorio de Portal: una tienda de discos retro con neón, estantes de discos
  y casetes, cajas de discos, sillón con audífonos, batería, piano, micrófono, bocinas, tele de karaoke y una cabina
  de DJ con el tocadiscos (que se mudó de Becarios junto con el cuadro de la carátula). Con guiños: el amplificador de
  Marty en _Volver al futuro_, la radio de _Portal_ y una guitarra de _Guitar Hero_.
- **Rockola con tres estilos**: clásica de los 50, setentera y digital. Un clic en ella y escoges cómo se ve; sus
  luces corren y la digital muestra la carátula de lo que suena.
- **Bodega** en el Sótano: un clic en el estante muestra, con miniaturas, todos los muebles que no están puestos en
  la oficina (y los personajes en pausa). "Sacar" abre el editor con el mueble listo para colocarlo; lo que borras
  vuelve solo a la bodega. Detalles en [features/bodega](features/bodega/README.md).

## 30 de octubre de 2026

- **La música sin Spotify abierto en la computadora.** La oficina se puede conectar a tu cuenta de Spotify
  (Ajustes → Música → Conectar con Spotify) y así ve lo que suena en el celular o en una bocina aunque el Spotify de
  la PC esté cerrado o en pausa. Con Spotify abierto y sonando aquí, la extensión sigue mandando como antes. Los
  botones de la música, también los de otras pantallas, funcionan igual por esa vía. Hace falta una app gratuita
  en el panel de desarrollador de Spotify; cómo, en [features/musica](features/musica/README.md).

## 25 de octubre de 2026

- **Sala de GitHub**, abajo de la sala de cómputo. Cada archivero es uno de tus repos y sube de nivel con los
  commits (madera, metal y oro), junta hojas encima y prende un foco verde si hubo push esta semana. En la pared,
  tu gráfica de contribuciones y un corcho con los PRs abiertos. Al pasar el mouse sale el nombre del repo; un clic
  abre la lista con enlaces. Los datos salen de `gh`. Detalles en [features/github](features/github/README.md).
- **Fable en el uso de Claude.** La barra de abajo, el tablero de Código (ahora con tres tubos: 5 horas, semana
  y Fable) y el detalle muestran el límite semanal de Fable cuando lo hay, y Fable siempre sale en la lista por
  modelo. Como la barra de estado de Claude Code no manda ese límite, la oficina le pregunta a Claude Code su
  `/usage` al abrirse y cada 5 minutos mientras está abierta (no abre sesión ni gasta).
- **La sala de cómputo tiene más vida**: piso de madera, 6 escritorios con su juguete cada uno (Groot, cubo
  Rubik, Game Boy…), plantas, lámpara de lava, pósters y una esquina de café con máquina de snacks y tapete.
- **Botones de la música en otras pantallas.** Una pantalla de la casa ya no solo ve lo que suena: también puede
  regresar, pausar, adelantar y subir o bajar el volumen del Spotify de la PC, por el mismo puerto de pantallas.
- **Volumen y tempo**: la extensión de Spotify ahora cuenta el volumen y los pulsos por minuto de la canción (para
  que las mascotas de otra pantalla se muevan al ritmo), y manda la carátula más grande. Hay que volver a
  instalarla desde Ajustes.

## 24 de octubre de 2026

- **La música en otras pantallas.** Javbots puede compartir lo que suena (canción, posición, letra y carátula)
  con otra pantalla de la casa, como una tablet, por un puerto aparte. Viene apagado; se prende con `screenPort`
  en `music.json`. Detalles en [features/musica](features/musica/README.md#pantallas-en-la-red-opcional).
- **La letra ya no se atrasa al adelantar la canción**: la extensión de Spotify avisa en cuanto la posición
  brinca (hay que volver a instalarla desde Ajustes).
- **Los agentes se quedan quietos trabajando.** Antes caminaban a otro cuarto cada vez que cambiaban de
  herramienta (leer, editar, correr un comando), y pasaban medio turno en el pasillo. Ahora trabajan todo el
  turno en su escritorio y lo que hacen se ve ahí mismo: chispas de 88 mph al terminar un comando, confeti con
  cada commit, lágrimas si algo falla. El permiso todavía los lleva con Senku. Al terminar se quedan en su
  lugar, y a los 45 s se van a la sala de descanso (tele, puffs y Pac-Man) en vez de pasear por toda la oficina.
- **Siempre se sabe quién trabaja en qué**: encima de cada agente que trabaja sale una etiqueta chiquita con lo
  que hace y cuánto lleva ("Editando App.tsx · 3 min").
- **Uso de Claude** (opcional): una barra abajo a la izquierda con los límites del plan (5 horas y semana) y, al
  hacer clic, lo que lleva cada agente (costo estimado, tokens y contexto). Los datos salen de la barra de
  estado de Claude Code. En el detalle sale lo que lleva cada modelo (Opus, Fable…). Detalles en
  [features/usage](features/usage/README.md).
- **Código creció**: ahora ocupa lo que eran Light Labs y Senku, con 7 puestos más. Las piezas de Mega Man se
  juntaron en una esquina y Senku quedó como rincón (ahí siguen yendo a pedir permiso). En la pared hay un
  **tablero de uso** con dos tubos que se llenan (5 horas y semana) y un clic abre el detalle.
- **Sala de cómputo de becarios**: una sala nueva a la derecha, con 9 computadoras, donde trabajan los becarios.
  Becarios (los sillones) queda para su descanso y la fiesta.
- **Nombres de pestaña de herdr**: si usas [herdr](https://herdr.dev), cada personaje lleva el nombre de su
  pestaña en vez del de la carpeta. Detalles en [features/herdr](features/herdr/README.md).

## 15 de octubre de 2026

- **Seis becarios nuevos.** Chell ahora también manda a **P-body y Atlas**, los robots del cooperativo de Portal 2
  (además de Wheatley). Y hay **comodines** que le sirven a cualquier jefe: **Toad**, un **Moogle** que flota y
  aletea, un **Stormtrooper** y un **guardia del Juego del Calamar**. Salen cuando el jefe ya mandó a todos sus
  becarios propios, en vez de repetir uno, y conservan sus colores.

## 14 de octubre de 2026

- **Música de Spotify en la oficina** (opcional, con [Spicetify](https://spicetify.app)). Una columna a la
  derecha muestra la carátula, la canción, el artista y el tiempo, sin tapar nada de la oficina. En Becarios hay
  un tocadiscos que gira y suelta notitas mientras suena, y arriba un cuadro con la carátula en pixel art. Se
  instala desde Ajustes. Un clic en el tocadiscos esconde o muestra la columna. Detalles en
  [features/musica](features/musica/README.md).
- **Letras de las canciones**: karaoke en la columna (la línea que se canta, resaltada) y un globito arriba del
  tocadiscos. Salen de Spotify y, si no hay, de [LRCLIB](https://lrclib.net). Mientras se buscan, Hunter y Tango
  corren por la columna.
- **Botones de reproducción** en la columna: anterior, pausa/play y siguiente. La música viene apagada en las
  computadoras sin Spicetify (se puede prender en Ajustes).

## 12 de octubre de 2026

- **Pizarrón de actividad.** En la pared del pasillo hay un pizarrón con una rayita de color por agente, que crece
  entre más trabaja. Al darle clic, o con el botón nuevo de la columna de íconos, se abre un panel con lo que hizo
  cada agente desde que abriste la página: archivos que editó y leyó, comandos, commits, pruebas, búsquedas en
  internet, becarios que mandó y fallas. Lo que hace un becario cuenta para su jefe.

  ![El panel del pizarrón](docs/capturas/pizarron-panel.png)

- **Ícono propio.** Un monitor con carita de bot: en la pestaña del navegador (que ahora se llama "Javbots"), en el
  acceso directo y en la consola del servidor en la barra de tareas de Windows.
- **Guía para agregar pixeles** ([docs/agregar-pixeles.md](docs/agregar-pixeles.md)): muebles, animaciones, luces,
  personajes y mascotas.
- **Librerías al día** con sus arreglos de seguridad (Fastify, React, Vite, entre otras).
- **Huevo de pascua en el Sótano.** Algo le pasa a Isaac si lo molestas lo suficiente (pista: once). Baila con una
  musiquita de 8 bits propia; si dejas un archivo `webview-ui/public/privado/isaac-dance.ogg` (esa carpeta no se
  sube), suena ese en su lugar.
- **Holograma animado.** Un mueble de tipo `HOLO_BUST` (ponlo con tu propio arte en una carpeta externa de pixeles)
  parpadea como los fantasmas Jedi y de noche alumbra a su alrededor.

## 11 de octubre de 2026

- **Luz para las mascotas de noche.** Cada mascota trae una lucecita que la sigue al caminar, del color que pongas en
  su `manifest.json` (`"lightColor"`).
- **Rayo de la cápsula de Light Labs** más largo, más brillante y constante; de noche ilumina alrededor.
- **README con capturas** y créditos para cada quien.

## 7 de octubre de 2026

- **Modo fiesta.** Cada turno terminado se festeja con un brinco y confeti; si trabajaron varios y todos acaban, hay
  fiesta en la sala de becarios (con luces de disco de noche).
- **Tiempo libre.** Después de 45 segundos sin trabajo, cada agente se pone a hacer algo: tele, consola, leer,
  meditar, café, Pac-Man o ver las estrellas de noche.
- **Botones nuevos:** Captura (foto PNG de toda la oficina) y "ver toda la oficina" para que quepa en la ventana.
- **Arreglos:** becarios en segundo plano que se iban antes de tiempo, agentes fantasma y agentes que se quedaban
  sentados.

## 5 de octubre de 2026

- **Oficina grande con nueve cuartos temáticos**, uno por tarea: Código (Matrix, Tron), Archivo Jedi, Light Labs
  (Mega Man), Senku (Dr. Stone), El Anillo, Taller (Volver al Futuro, Akira, Initial D), Aperture (Portal),
  Becarios y Sótano (The Binding of Isaac).
- **Personajes propios:** 6 jefes y 9 becarios. Cada jefe manda a sus propios becarios.

## 3 de octubre de 2026

- **Primera versión de Javbots**, sobre Pixel Agents de Pablo De Lucca.
- Todo en español; estado **"pensando"** cuando le escribes a una sesión (tu mensaje nunca sale de tu computadora);
  nombres completos de las carpetas.
- **Efectos:** sombras, personajes que respiran, muebles animados, partículas y ciclo de día y noche con luces.
- **Zonas por tarea:** cada personaje camina al cuarto de lo que está haciendo.
