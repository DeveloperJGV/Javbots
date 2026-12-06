# Música (feature opcional)

La oficina muestra lo que suena en **Spotify**: una columna a la derecha con la carátula, la canción, el
artista, el álbum y el tiempo; un **reproductor** en la sala de música que suelta notitas mientras suena, y un
**cuadro** en la pared con la carátula en pixel art. Sin música, todo se queda quieto y la columna se quita.

**Un clic en el reproductor** abre su menú: escoges cómo se ve (tocadiscos, que gira; rockola clásica, setentera o
digital, que muestra la carátula en su pantalla) y escondes o muestras la columna (el navegador lo recuerda).

**Letras:** karaoke en la columna (línea anterior, la que se canta y la siguiente) y la línea actual en un globito
arriba del reproductor del piso que estás viendo (una ♪ entre líneas y en las instrumentales, que LRCLIB marca así);
si el reproductor no se ve en pantalla, el globito se queda chico arriba al centro. Se apaga en Ajustes (lo recuerda
el navegador). Cada piso puede tener su propio reproductor: la Planta baja, el piso Personal y el Roof garden traen
uno. La extensión manda la letra de Spotify (la misma de la app, endpoint no oficial que puede
cambiar); si Spotify no tiene, o no contesta en 4 s, el servidor la busca en [LRCLIB](https://lrclib.net)
(comunitaria: se descartan las que traen casi nada). Solo se muestran; no se guardan. Mientras se buscan, Hunter y
Tango (los perros del autor) cruzan la columna corriendo; si no aparece, sale "No encontré la letra". La tira de los
perros se arma con `arte/perros.py`.

**Botones:** anterior, pausa/play y siguiente. Viajan por un WebSocket que la extensión mantiene abierto
(`/api/music/control`, con el token de música); solo los manda quien abrió la oficina con su token.
La extensión contesta cada orden por el mismo canal y la consola de la oficina lo anota (`[Musica] Spotify hizo
"next"`, o `Spotify no pudo "previous": <motivo de Spotify>`; si no contesta en 2.5 s, `no confirmó`: una
extensión instalada antes de este cambio). Los botones del panel no esperan esa respuesta; las otras pantallas sí
(ver abajo), y el último resultado sale en `lastControl` de `GET /api/music/now`.

**Apagada sin Spicetify:** mientras nadie elija en Ajustes, la música se prende sola solo donde Spicetify está instalado.

Necesita [Spicetify](https://spicetify.app) (Spotify de escritorio con extensiones). Sin Spicetify, Javbots
funciona igual.

## Instalar

1. Instala Spicetify y abre la oficina.
2. **Ajustes → Mostrar música de Spotify → Instalar la extensión en Spotify.** Javbots copia
   `javbots-musica.js` a la carpeta de extensiones de Spicetify (con la dirección de la oficina y su token ya
   puestos), la activa y corre `spicetify apply` (Spotify se cierra y se vuelve a abrir).

A mano: copia `spicetify/javbots-musica.js`, llena `SERVER` y `TOKEN` (Ajustes → "Copiar el token"), ponla en
`<spicetify path userdata>/Extensions` y corre `spicetify config extensions javbots-musica.js` y `spicetify apply`.

## Cómo funciona

```
Spotify + Spicetify ── javbots-musica.js ──POST /api/music──▶ servidor ──musicNowPlaying──▶ página
                                         ──POST /api/music/lyrics──▶   ──musicLyrics────▶
                     (cambio de canción,       (token de música)   (baja la carátula   (columna, tocadiscos,
                      pausa, latido 15 s)                           de Spotify)          cuadro)
```

- **Privacidad:** todo se queda en tu computadora. La canción no se guarda en disco. El servidor solo descarga
  carátulas de los servidores de imágenes de Spotify.
- **Token:** `~/.pixel-agents/music.json` guarda un token solo para la música (no sirve para nada más) y si el
  feature está prendido. El token de la oficina cambia en cada arranque; este no, para que la extensión siga
  funcionando.
- Si pasan 90 s sin noticias de la extensión (Spotify cerrado), la canción desaparece.
- **Otros dispositivos (Echo, bocinas):** la extensión manda lo que el Spotify de escritorio sabe de la
  reproducción, incluido el nombre del dispositivo cuando no es la computadora. Con Spotify cerrado en la
  computadora, la oficina puede seguir viendo lo que suena si la conectas a tu cuenta (sección siguiente).

## Sin Spotify abierto en la computadora (opcional)

La oficina puede preguntarle directamente a tu cuenta de Spotify qué suena (en el celular, una bocina, otra
computadora…) con la API web de Spotify. Hace falta una app en el
[panel de desarrollador de Spotify](https://developer.spotify.com/dashboard) (gratis, con tu misma cuenta):

1. Crea la app (Web API) y en sus _Redirect URIs_ agrega `http://127.0.0.1:3100/api/music/spotify/callback`
   (con el puerto en que corre la oficina).
2. Pon su _Client ID_ en `~/.pixel-agents/music.json` y reinicia la oficina:

   ```json
   { "enabled": true, "token": "…", "spotifyClientId": "…" }
   ```

3. En Ajustes → Música, **Conectar con Spotify**: se abre la página de Spotify, aceptas y listo. La sesión queda
   en `music.json` (`spotifyRefreshToken`); **Desconectar de Spotify** la borra.

No hay _client secret_: el inicio de sesión usa PKCE, así que nada de la app queda expuesto. Mientras el Spotify de
la computadora esté abierto y sonando, la extensión sigue siendo la fuente (trae la letra de Spotify, el tempo y
avisa al instante); la cuenta se consulta cada 4 s solo cuando la extensión no reporta nada o reporta pausa, y si
en otro aparato sí suena algo, gana ese. La letra entonces viene de LRCLIB. Los botones de la música (también los
de otras pantallas) funcionan igual sin la extensión, a través de la API.

Si Spotify se queda trabado repitiendo la misma canción sin avanzar, la oficina espacia sus preguntas (2 s, 5 s y
luego el ritmo de pausa) y, pasados 6 s, deja de darla por viva. Lo que pasa con la música queda en
`~/.pixel-agents/musica-bitacora.log`: cambios de canción, ritmo y por qué, 429, tope de la hora y cuenta que suena
(sin tokens; pasando 256 KB rota a `.1`).

### Una segunda cuenta (opcional, solo lectura)

Si en la casa suena otra cuenta de Spotify, la oficina también puede seguirla: en Ajustes → Música, **Conectar otra
cuenta** abre el mismo inicio de sesión de Spotify, pero pidiendo solo leer lo que suena (`user-read-playback-state`,
`user-read-currently-playing`). Entra con la otra cuenta (en una ventana privada, para no usar la sesión que ya tiene
el navegador). Con la app de Spotify en modo de desarrollo, esa cuenta tiene que estar agregada en _User Management_
del panel de la app. La sesión queda aparte en `music.json` (`spotifyGuestRefreshToken`); **Desconectar la cuenta…**
borra solo esa.

- A la segunda cuenta solo se le pregunta cuando la principal está en pausa, sin nada o trabada (repitiendo lo
  mismo). Si la segunda suena, la oficina la sigue y a la principal le pregunta una vez por minuto, para regresar a
  ella en cuanto suene. Si las dos están quietas, a la segunda le pregunta a lo más cada 30 s.
- Las dos cuentan en el mismo tope de 600 llamadas por hora, y un 429 a cualquiera calla a las dos (es la misma app).
- Los botones siguen mandando solo a la cuenta principal. Mientras se ve la canción de la segunda, los botones por la
  API no mandan nada (dicen «Suena la otra cuenta…»), para no arrancar o saltar algo en la principal sin querer.
- Cada cuenta se llama con una etiqueta: `principal` e `invitada`, o lo que pongas en `music.json` con
  `spotifyMainLabel` y `spotifyGuestLabel`. `/api/music/now` dice cuál suena en `account`.

## Playlist del día (opcional, con la cuenta conectada)

Un clic en la **prensa de vinilos** de la sala de música (o en el neón "Hoy suena") abre el panel **Playlist del
día**. Arriba está la **plática**: le escribes a la lista y ella contesta. Si en la computadora está **Claude Code**
con sesión de suscripción, contesta Claude; si no, contestan las reglas de siempre (más abajo). Nada se rompe sin él.

### Platícale a la lista

Escribes lo que quieres oír como se lo dirías a alguien ("rock en español para manejar de noche, que vaya subiendo de
energía, nada de baladas"), escoges 30 min, 1 h o 2 h y das **Platicar y armar**. Claude contesta en corto y arma la
lista; luego le sigues escribiendo para ajustarla ("quítale lo lento y que dure media hora más", "¿por qué ese
orden?"). La plática se queda mientras armas esa lista: se borra al crearla o al cancelarla.

- **Mensajes largos:** hasta 2000 caracteres con Claude (500 con las reglas). Enter manda; Mayús + Enter es otra línea.
- **Mientras piensa** gira un vinilo en el panel, la prensa de la sala parpadea y hay un botón **Detener**.
- **Modelo:** Sonnet de fábrica, o Haiku (más rápido), con los botones del panel. Se guarda en `playlists.json`
  (`claudeModel`).
- **Cómo lo corre:** `claude -p` con el runner del asistente de Ofertas (`features/ofertas/server/asistente/`), pero
  **sin ninguna herramienta** (`--tools ""`): no ve archivos, no corre comandos, no busca en internet. Va en una
  carpeta temporal vacía, sin ajustes ni hooks del usuario, sin guardar la sesión, con entorno limpio (sin
  `ANTHROPIC_*`), tope de 4 turnos y 3 minutos. Antes de cada mensaje revisa que la sesión sea de **suscripción**; si
  no, no corre. Cada mensaje manda la plática entera (el CLI no guarda nada). Otra ruta al CLI: `JAVBOTS_CLAUDE_COMMAND`.
- **Qué contesta:** un mensaje corto y, cuando cambia la lista, la lista completa como artista + título. Es dato no
  confiable: se valida y se recorta. La oficina busca cada canción en Spotify (con tope de búsquedas), tira las que no
  existen o están en el bote, las de los días recientes (si lo pediste) y las de artistas que no quieres, y la ajusta a
  la duración. Si queda corta, le pide a Claude reemplazos **una** vez más. En la plática sale cuántas no estaban.
- **Tu música en el prompt:** antes de hablar con Claude, la oficina arma un resumen de tu Spotify: artistas que más
  escuchas (últimas semanas, últimos meses, de siempre), canciones que más escuchas, tus listas (solo las tuyas) con
  cuántas canciones traen, los artistas con más canciones tuyas (me gusta + tus listas) y una muestra de 80 canciones
  tuyas. Las palabras de tus últimos mensajes ("anime", "covers", "rock", "80s") filtran esa muestra por el nombre de
  la lista, el título, el álbum y el artista; Spotify ya no da géneros, así que el nombre de tus listas es la mejor
  pista. Sin otra indicación, "rock" es rock como el que tú escuchas, y nada de pop infantil o de TV si no lo pides. Si
  pides "de lo mío" o "como lo que me gusta", Claude escoge sobre todo de esa muestra; esas canciones se toman tal cual
  de tus listas (la versión que guardas, sin buscar). El resumen se lee una vez cada 30 min (comparte caché con las
  recetas) y agrega unos 5 000 tokens a cada mensaje. Si Spotify falla al leerlo, la plática sigue sin él.
- **Si Claude falla** (sin sesión, tardó, respondió algo raro), ese mensaje lo contestan las reglas y el panel lo avisa
  ("Se usaron las reglas: …"). Si el CLI no está o no tiene suscripción, la oficina deja de intentarlo 10 min.
- **Con reglas:** el primer mensaje es la búsqueda (lo de abajo); los siguientes solo suman lo que las reglas
  entienden (géneros, décadas, "nada de…", "para descubrir", la duración, "media hora más") y la lista se arma de nuevo.

En la vista previa, cada canción tiene **Quitar** (sale de esta lista y no vuelve a ella; en otras listas sí puede
salir), **Cambiar** (otra parecida en su lugar), **Más así** (unas parecidas justo después) y **Esta no** (al bote: no
vuelve a salir en ninguna lista). Con Claude, **Cambiar** y **Más así** se le piden
en la plática; con reglas, salen del mismo artista o la misma década. **Rehacer todo** tira la lista y arma otra con lo
mismo que han platicado.

**Lo que sé de tus gustos:** solo se guarda lo que dices **para siempre**, con palabras claras ("nunca me pongas
reggaetón", "odio la banda", "no me gusta el jazz", "me encanta Caifanes", "siempre algo de rock"). Lo demás ("nada de
reggaetón", "más rock") vale solo para la lista que estás armando. La oficina revisa esas palabras en tu mensaje aunque
Claude anote algo de más. Lo que se guarda va a `~/.pixel-agents/gustos-musica.json` y entra a cada lista nueva: Claude lo
lee todo; las reglas quitan los artistas que no quieres, suben los que sí y no buscan los géneros que no quieres. En el
panel se ve cada gusto y se borra con su ×. Las canciones que no quieres viven en el bote.

### Con reglas (sin Claude)

Del texto se entiende, sin importar mayúsculas ni
acentos: la duración ("media hora", "2 horas"; siempre queda en 30 min, 1 h o 2 h, y lo escrito gana a los botones),
décadas o años ("de los 80", "noventas", "2005", "del 1990 al 1995"), géneros comunes ("rock en español", "cumbia",
"jazz"…), "solo lo mío" / "mis me gusta" y "para descubrir" / "nuevas". Con eso busca en Spotify: tus listas cuyo
nombre se parece, listas públicas parecidas (cuenta las canciones que se repiten entre ellas), canciones que casan
con las palabras (con filtros de género y año) y discos de los artistas que nombres. Lo tuyo (lo que más oyes, tus
me gusta, tus listas) sube; lo del bote nunca sale. La vista previa dice de dónde salió ("De 3 listas públicas
parecidas, 5 canciones que casan con lo que pediste y 4 canciones tuyas"); si no encontró nada lo dice y propone
quitar palabras. Las llamadas tienen tope (`PLAYLIST_SEARCH_MAX_CALLS`) y lo que Spotify no deja leer se salta.
Palabras de ánimo ("más movida") no se entienden con reglas: para eso está Claude.

Ojo: desde 2026 Spotify solo deja leer las canciones de **tus** listas (o colaborativas); las de otras personas
responden 403. La oficina lo intenta una vez por sesión y, si Spotify dice que no, sigue con búsqueda de canciones y
artistas y lo avisa.

Debajo siguen las recetas y "A mi gusto", con botones:

- **De dónde:** lo que más escuchas, tus "me gusta", cualquiera de tus listas, una sorpresa (tres de tus listas al
  azar) o artistas de entre los que más oyes (sus discos más nuevos y alguno más).
- **Década** (por la fecha del álbum), **duración** (30 min, 1 h o 2 h) y **mezcla:** solo lo tuyo o con algo para
  descubrir (canciones que no tienes, de discos de los artistas que salieron), sin repetir lo de las listas de estos
  días. Nunca pone el mismo artista dos veces seguidas si hay con qué evitarlo.
- **Recetas rápidas:** combinaciones con nombre que arman con un clic ("Lo de siempre", "Para trabajar"…). Se editan,
  se quitan y puedes guardar las tuyas.

Antes de crear nada ves la **vista previa** (canciones y duración), con **Rehacer todo** y los botones de cada
canción (arriba). El bote se revisa en su pestaña, o con un clic en el **bote** que está junto a la prensa; de ahí se
pueden sacar.

**Crear en Spotify** la crea en tu cuenta como "Hoy suena · 12 nov · Para trabajar" (o con las primeras palabras de
lo que escribiste; tu texto va en la descripción de la lista) y, si quieres, la pone a sonar (necesita Spotify
abierto en algún aparato). Con cada lista se guarda qué se pidió (texto o receta) para poder mejorarla después.

**Mis listas** muestra todas las que hizo la oficina: nombre, fecha, canciones, duración (en medias horas) y con qué
se hizo. En cada una:

- **Tocar**, y **Guardar** si todavía no la decides.
- **Modificar:** cambiar el nombre, ver sus canciones, quitar las que quieras, buscar y agregar otras; **Guardar
  cambios** lo manda a Spotify.
- **Mejorar:** un cuadro "¿qué le cambio?" con las mismas reglas, y botones que siempre se pueden cumplir: **Más
  canciones (+30 min)**, **Cambia las que mandé al bote**, **Otra tirada con la misma idea** y **Más para
  descubrir**. Primero enseña qué quita y qué agrega; solo cambia algo cuando dices **Sí, aplicar**.
- **Borrar** en dos pasos (se quita de tu biblioteca).

Si quitaste una lista desde Spotify, al abrir "Mis listas" sale marcada ("Ya no está en tu Spotify") y se quita de
aquí sin error. Al día siguiente el panel pregunta por las que quedaron sin decidir; la oficina **nunca borra una
lista por su cuenta** y solo toca las que ella creó (guarda sus ids en `~/.pixel-agents/playlists.json`, junto con
las recetas y el bote).

Permisos: además de los de arriba pide `playlist-read-private`, `playlist-modify-private`,
`playlist-modify-public`, `user-library-read` y `user-library-modify` (este último porque hoy Spotify quita una
lista de la biblioteca con `DELETE /me/library`). Si conectaste la cuenta antes de que existiera esta función, el
panel lo dice y trae el botón **Reconectar Spotify**.

Lo que Spotify ya no deja (2026): recomendaciones, géneros de un artista, "lo más popular" de un artista, leer
listas ajenas, y la búsqueda da 10 resultados por página. Por eso "descubrir" sale de los discos de tus artistas y
el género solo funciona como filtro de búsqueda (`genre:`). Los
discos de un artista gastan rápido la cuota de la API; si Spotify pide esperar, la lista sale solo con lo tuyo y el
panel lo avisa. Una lista creada con `public: false` no aparece en tu perfil, pero Spotify ya no la marca como
privada del todo: eso se cambia a mano en Spotify.

## Pantallas en la red (opcional)

Otra pantalla de la casa (una tablet que muestra la letra, por ejemplo) puede leer lo que suena y usar los botones
de la música. La oficina sigue escuchando solo en `127.0.0.1`; esto abre **otro puerto** que nada más da la
canción, la letra y la carátula, y recibe los botones de reproducción. Viene apagado. Para prenderlo, agrega `screenPort` a `~/.pixel-agents/music.json` y reinicia la oficina:

```json
{ "enabled": true, "token": "…", "screenPort": 3101 }
```

| Ruta                      | Qué hace                                                                                                                                                                                                                                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/music/now`      | `{ track, lyrics, lyricsLoading, lastControl? }`. `track.positionMs` ya viene adelantada al momento de pedirla; `track.volume` (0..1) y `track.tempo` (pulsos por minuto) si la fuente los sabe. `lastControl` (desde el primer botón): `{ action, ok, reason?, unconfirmed?, at }`                                             |
| `GET /api/music/cover`    | La carátula (imagen)                                                                                                                                                                                                                                                                                                            |
| `POST /api/music/control` | `{ "action": "previous" \| "togglePlay" \| "next" \| "volumeUp" \| "volumeDown" }`. Espera a Spotify (2.5 s como mucho): 200 `{ ok: true }` si lo hizo; 502 `{ error: "spotify", reason }` si no pudo; 200 `{ ok: true, unconfirmed: true }` si nadie contestó a tiempo. 409 si no hay extensión conectada ni cuenta de Spotify |

Campos que se agregaron el 6 de diciembre de 2026 a `GET /api/music/now` (los de antes no cambian):

| Campo         | Cuándo viene                   | Qué es                                                                                                                                                                                                                                                                                                                                                                   |
| ------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `reason`      | Sin letra o sin canción viva   | `{ code, text, until? }`. `code`: `frozen` (Spotify no avanza), `no-answer` (Spotify no contesta), `budget` (pausa por tope de llamadas, `until` = hasta cuándo, ms), `wait` (Spotify pidió esperar, `until`), `nothing` (nada sonando), `no-lyrics` (sin letra o instrumental). `text` es la frase en español, lista para mostrar. Mientras se busca la letra no viene. |
| `account`     | La fuente es la Web API        | La etiqueta de la cuenta que suena (`principal`, `invitada`).                                                                                                                                                                                                                                                                                                            |
| `translation` | Hay letra y no está en español | `{ from, to: "es", lines }`: `lines[i]` es la traducción de `lyrics.lines[i]` (los renglones vacíos o de ♪ quedan `""`).                                                                                                                                                                                                                                                 |

`fresh` cambió en un caso: cuando Spotify repite la misma canción sin avanzar por más de 6 s, `fresh` es `false` y
`reason.code` es `frozen`, aunque la oficina le acabe de preguntar. La canción y la letra siguen ahí: una pantalla que
lea `reason.code === "frozen"` sabe que la oficina sí está viva y que preguntarle ella a Spotify daría lo mismo.

La traducción usa el servicio gratis de Google sin llave (`translate_a/single?client=gtx`, no oficial): una consulta
por canción, con tiempo límite de 8 s y sin reintentos; se guarda en `~/.pixel-agents/musica-traducciones/` (500
canciones como mucho). Si la letra ya parece español no se pregunta nada. Si falla, la letra sale igual, sin
traducción. `JAVBOTS_TRANSLATE_URL=off` la apaga (las pruebas lo hacen).

Todas piden `Authorization: Bearer <token de música>`. Cualquiera en tu red que tenga ese token puede ver qué
escuchas y cambiar de canción o de volumen (nada más): no lo compartas. Windows puede pedir permiso en el firewall la primera vez.

La extensión avisa también cuando adelantas o regresas la canción (antes solo al cambiar de canción, al pausar y
cada 15 s), así la letra en otras pantallas no se queda atrás. También cuenta el volumen y el tempo, y obedece los
botones de volumen. Para tenerlo, vuelve a instalar la extensión desde Ajustes.

## Rueda de volumen (opcional, solo Windows)

"Rueda de volumen" es un programa aparte, para Windows, que hace que las teclas de volumen (las del teclado o la
rueda de un ratón con control multimedia) sigan a la música: si Spotify suena en otro aparato (una bocina, otra
computadora), le suben y le bajan a ese aparato por la API de Spotify; si suena en esta computadora o no suena nada,
mueven el volumen de Windows como siempre. El programa no viene en este repositorio; la oficina solo lo enseña y lo
maneja. Donde no está (o fuera de Windows), no aparece nada.

**Dónde se ve:**

- En el **menú del reproductor** (un clic en el reproductor): una escenita en pixel art con un amplificador, su
  perilla y su anillo de luces, un display digital con el volumen y un cable que va a la bocina o a la computadora,
  según a dónde va la rueda. La perilla gira cuando cambia el volumen y la bocina suelta notitas mientras suena.
  Abajo: a dónde va la rueda y por qué, la última vuelta que dio, y los botones **Apagar / Prender**, **Pausar** e
  **Iniciar sesión de Spotify** (si al programa le falta).
- En **Ajustes → Música**: una línea con el estado y **Opciones de la rueda**, que abre su panel: la misma escena,
  prender y apagar, pausar, aviso en pantalla al girar, arrancar con Windows, el paso por vuelta (1, 2, 3, 5 o 10) y
  el nombre de esta computadora en Spotify. Si el programa nunca se ha corrido aquí, dice cómo prenderlo la primera
  vez (a mano, una vez).

**Cómo habla con el programa:** por archivos en su carpeta de datos, `%APPDATA%\rueda-volumen\` (otra con `JAVBOTS_RUEDA_DIR`). Solo quien abrió la oficina con su token lo ve y lo maneja.

| Archivo         | Quién lo escribe | Para qué                                                                                                                                   |
| --------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `estado.json`   | el programa      | Prendido, pausado, sesión, a dónde va la tecla y por qué, el aparato y su volumen, la última tecla                                         |
| `ajustes.json`  | los dos          | Pausa, paso, aviso, nombre de la computadora. La oficina valida tipos y rangos y lo reescribe de forma atómica, sin tocar las demás llaves |
| `lanzador.json` | el programa      | El intérprete de Python y el `rueda.pyw` con que se prende                                                                                 |

La oficina lee los archivos cada segundo mientras hay una página abierta y avisa a la página solo si algo cambió.
Para prender, apagar, iniciar sesión o cambiar el arranque con Windows corre **solo** lo que dice `lanzador.json`
(un `pythonw.exe`/`python.exe` con ruta completa que exista y un `rueda.pyw` con ruta completa que exista), con
argumentos fijos (`--salir`, `--iniciar-sesion`, `--arranque si|no`); nada que venga de la página llega a la línea de
comandos. Si el programa se cerró de golpe, la oficina lo ve apagado (revisa que su proceso exista).

## Carpetas

| Carpeta                                   | Qué hay                                                                                                                                                                                                                                                                          |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `server/`                                 | Ruta `/api/music`, token, carátulas, instalación en Spicetify, puerto de pantallas (`screenServer.ts`), API web de Spotify (`spotifyApi.ts`)                                                                                                                                     |
| `webview/`                                | Columna, sección de Ajustes, estado, tocadiscos que gira, cuadro y notas                                                                                                                                                                                                         |
| `spicetify/`                              | La extensión que corre dentro de Spotify                                                                                                                                                                                                                                         |
| `assets/furniture/`                       | Muebles `TURNTABLE` y `ALBUM_FRAME` (esbuild los copia a `dist/assets`)                                                                                                                                                                                                          |
| `arte/`                                   | Originales de PixelLab, `armar.py` (muebles) y `poner-en-plano.cjs` (los pone en un `layout.json`)                                                                                                                                                                               |
| `test/`                                   | Pruebas del servidor y de la página (corren con `npm test`)                                                                                                                                                                                                                      |
| `server/playlists/`, `webview/playlists/` | Playlist del día: reglas (`generator.ts`), el texto (`describe.ts`) y su búsqueda (`describeSearch.ts`), la plática con Claude (`claudeChat.ts`), los gustos (`tastes.ts`), llamadas a Spotify, `playlists.json` y el panel                                                      |
| `server/rueda/`, `webview/rueda/`         | Rueda de volumen: lectura y escritura de sus archivos, el lanzador (`ruedaFeature.ts`, `ruedaFiles.ts`), la escena de la perilla (`ruedaScene.ts`), textos y paneles                                                                                                             |
| `test/dobles/`                            | Spotify de mentira para pruebas (`fakeSpotify.ts`) y para una oficina aislada (`servidor.ts`, con `JAVBOTS_SPOTIFY_API_URL` y `JAVBOTS_SPOTIFY_ACCOUNTS_URL` apuntando a 127.0.0.1); Claude de mentira (`claudeFalso.mjs`, lee el catálogo que escribe `servidor.ts --catalogo`) |

Puntos donde toca al resto del proyecto (todos chicos y marcados con `features/musica`): mensajes en
`core/asyncapi.yaml`, `features` en `server/src/httpServer.ts` + `cli.ts`, la columna en `App.tsx`, la sección
en `SettingsModal.tsx`, el tocadiscos y las notas en `officeState.ts`, el tipo de partícula `note`, el ancho en
"ver toda la oficina" y la configuración de compilación (`esbuild.js`, `tsconfig`, `vitest`, lint).
