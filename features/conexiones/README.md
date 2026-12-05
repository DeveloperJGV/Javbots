# Conexiones

El tablero de todo lo que la oficina necesita para funcionar. Vive en la pestaña «Conexiones» del HQ y en dos piezas
de su piso: el rack, con un foco por cada servicio de fuera, y la consola, que dice cuántas piezas están en rojo y en
amarillo y trae los dos botones de las oficinas.

## Las dos máquinas

Lo primero de la pestaña: las dos computadoras frente a frente y entre ellas un cable por cada forma de estar
enlazadas (Tailscale, SSH, herdr de ida, herdr de vuelta, teclado compartido y las dos oficinas). Arriba, un titular:
«Todo conectado», «Falta 1 cosa: …» o «Faltan N cosas: …». Solo cuenta esos cables.

| Cable                | Quiere decir |
| -------------------- | ------------ |
| Verde, con paquetes  | Conectado    |
| Ámbar, que parpadea  | Con falla    |
| Rojo, partido en dos | Cortado      |
| Gris                 | Revisando    |

Tocar un cable abre ahí mismo la guía de esa pieza. Las pantallas son el sprite de PC de la oficina; la de la otra se
apaga cuando no se llega a ella de ninguna forma. Con «reducir movimiento» del sistema, nada se anima. La arman
`dosMaquinas()` (`webview/connectionsText.ts`) y `webview/DosMaquinas.tsx`.

Junto a cada computadora está su ayudante del HQ (el alto que flota o el bajito con ruedas, según
`ajustes.ayudantes.local` de `mando.json`), dibujado en vivo como en su piso:

| Cómo está | Cuándo                                                                            |
| --------- | --------------------------------------------------------------------------------- |
| Contento  | Todo conectado (destellos; el bajito con ojos de arco)                            |
| Señala    | Falta algo de su lado: apunta al cable (rayo o lupa) con un globo, «Falta SSH»    |
| Atento    | Falta algo del otro lado, o se está revisando: mira hacia el cable                |
| Dormido   | Su máquina no contesta (luz baja y unas «z»); el de aquí la señala: «No contesta» |

Un cable de ida o de los dos sentidos es de esta máquina; el de vuelta, de la otra. La regla es
`animosDosMaquinas()` (`webview/connectionsText.ts`); el dibujo, `features/mando/webview/personajes/maquinas.ts`.

## El tablero

Las piezas se agrupan en cuatro grupos:

- **Oficina:** el servidor, los hooks de Claude Code, el arranque y herdr.
- **Otra oficina:** la red hasta la otra máquina, su oficina y su herdr.
- **Cuentas:** la sesión de Google y cada permiso.
- **Cuartos:** las conexiones que reporta cada feature.

Cada renglón tiene:

- su semáforo;
- la hora en que se revisó, en formato digital;
- «Revisar ahora».

Un clic en el renglón abre su guía:

- qué es la pieza;
- los pasos, con el paso donde se quedó resaltado;
- qué hacer en rojo y en amarillo;
- un botón para cada paso que la oficina puede hacer sola, como volver a revisar, conectar Google o abrir la otra
  oficina.

La vista «Encendido» pone las piezas en el orden en que se prenden y cuenta cuántas están en verde. Cuando una pieza
no está en verde y su revisión sabe cómo arreglarla con los datos que encontró (un nombre, una dirección, un id),
la guía empieza con «Qué falta aquí» y esos pasos, con los comandos listos para copiar.

| Foco                | Estado | Quiere decir                          |
| ------------------- | ------ | ------------------------------------- |
| Verde               | `ok`   | Funciona                              |
| Amarillo (parpadea) | `warn` | Hay que atenderlo: por vencer o falló |
| Rojo                | `off`  | Falta la llave o no contesta          |
| Azul                | `idea` | Planeado, todavía sin código          |

El tablero nunca muestra llaves ni tokens, solo si están puestos.

## Las comprobaciones

Las comprobaciones:

- son baratas;
- tienen tiempo límite (2 s);
- nunca escriben nada;
- están detrás de la interfaz `Comprobador` (`server/comprobaciones.ts`), así que las pruebas la cambian por una
  falsa.

### El camino hasta la otra máquina (`server/encendido.ts`)

Cinco renglones del grupo «Otra oficina», en el orden en que se prenden. Cada comando lleva tiempo límite (4 s, SSH
8 s); con el reloj corren cada 2 min como mucho, y siempre con «Revisar ahora».

| Renglón                       | Qué revisa                                                                                               | Cómo                                                                                                                   |
| ----------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Tailscale en las dos          | Esta máquina con sesión y la otra entre tus máquinas y en línea                                          | `tailscale status --json`                                                                                              |
| SSH hacia la otra             | Entra sin clave y en menos de 3 s                                                                        | `ssh -o BatchMode=yes -o ConnectTimeout=5 <ssh> exit`                                                                  |
| herdr de aquí a la otra       | La otra agregada y activada aquí y el enlace contesta                                                    | `herdr machine list --json` y `herdr machine status <id> --json`; si marca error, `herdr --machine <id> status server` |
| herdr de la otra a aquí       | Esta agregada y activada allá y el enlace contesta; en Windows, el servidor de aquí fuera de la sesión 0 | Lo mismo, corrido allá por SSH, y los procesos `herdr.exe`                                                             |
| Teclado compartido (Deskflow) | Corre y, como cliente, la dirección de su servidor contesta; una IP de casa sale en amarillo             | Su `Deskflow.conf`, la lista de procesos y una conexión TCP al puerto 24800                                            |

`herdr machine status` puede decir que el servidor de allá está «stopped or incompatible» con un enlace que funciona
(visto desde Windows hacia macOS con herdr 0.9.5). Por eso, antes de pintar ámbar, se prueba el enlace de verdad con
una consulta que solo lee y no deja nada abierto.

Distingue «no agregada», «agregada pero desactivada» y «activada», en las dos direcciones, y dice el comando con el
id. Lo que es de Windows (la sesión 0) no se revisa en macOS. Nada cambia la configuración de Tailscale, SSH, herdr
ni Deskflow.

La otra oficina se busca así:

1. Una conexión TCP.
2. Su ruta pública `/api/conexiones/salud`, que solo dice que está viva y cómo está su herdr.
3. Si esa ruta no existe, `/api/health`, para una oficina de antes.
4. Si la conexión directa no entra (una oficina que solo escucha en su propia máquina), las mismas dos rutas se piden
   por SSH: `ssh <alias> curl -s -m 3 http://127.0.0.1:<puerto>/…`. No se abre ningún puerto a la red y no se manda
   ningún token. Con el reloj, esto corre cada 2 min como mucho.

Cada feature del servidor reporta sus propias conexiones con el método opcional `connections()` de `ServerFeature`.
Este feature las junta cada 30 s, cuando se abre la pestaña o cuando alguien da «Revisar ahora». Manda
`connectionsStatus` (en `core/asyncapi.yaml`) solo a las páginas con token.

## Las dos oficinas

Se configuran en `~/.pixel-agents/mando.json`; el tablero solo las lee:

```json
{
  "ajustes": {
    "estaOficina": "Windows",
    "otraOficina": {
      "nombre": "Mac",
      "host": "mac",
      "puerto": 3100,
      "ssh": "mac",
      "maquina": "mac"
    },
    "arranque": "manual"
  }
}
```

- Sin `otraOficina`, todo lo de la otra oficina sale «sin configurar».
- `ssh` es el alias de `~/.ssh/config` (o el host) por el que se entra a la otra máquina, y `maquina` su nombre en
  Tailscale y en herdr. Los dos son opcionales: sin `ssh` se usa `host`, y sin `maquina`, `ssh`.
- El botón «esta» marca dónde estás.
- El botón de la otra oficina abre su dirección, nunca con el token. Si la otra no contesta, o solo contesta por SSH,
  el botón queda apagado y dice por qué.
- `arranque: "manual"` quiere decir que la oficina se abre a mano a propósito. Sin eso, la falta de arranque
  automático sale en amarillo.

## Archivos

- `server/connectionsFeature.ts`: junta, revisa y manda el tablero, y sirve la ruta de salud.
- `server/tablero.ts`: arma las piezas y sus grupos.
- `server/comprobaciones.ts`: las revisiones reales.
- `server/encendido.ts`: el camino hasta la otra máquina (Tailscale, SSH, herdr, Deskflow).
- `guia/guias.ts`: la guía de cada pieza. Los números de paso coinciden con los que marca el servidor.
- `webview/TableroVista.tsx`: la pestaña del HQ.
- `webview/rackFurniture.ts`: prende los focos del rack.
- `webview/consolaFurniture.ts`: pinta los números y los botones de la consola.
- `arte/armar.py`: dibuja `CONNECTIONS_RACK` y `CONNECTIONS_CONSOLE`.
- `arte/sacar-del-sotano.cjs`: quita el rack viejo del Sótano de un layout guardado. Se corre a mano:
  `node features/conexiones/arte/sacar-del-sotano.cjs <layout.json>`.
