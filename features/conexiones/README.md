# Conexiones

El tablero de todo lo que la oficina necesita para funcionar. Vive en la pestaña «Conexiones» del HQ y en dos piezas
de su piso: el rack, con un foco por cada servicio de fuera, y la consola, que dice cuántas piezas están en rojo y en
amarillo y trae los dos botones de las oficinas.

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

La vista «Encendido» pone las piezas en el orden en que se prenden y cuenta cuántas están en verde.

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

La otra oficina se busca en tres pasos:

1. Una conexión TCP.
2. Su ruta pública `/api/conexiones/salud`, que solo dice que está viva y cómo está su herdr.
3. Si esa ruta no existe, `/api/health`, para una oficina de antes.

Cada feature del servidor reporta sus propias conexiones con el método opcional `connections()` de `ServerFeature`.
Este feature las junta cada 30 s, cuando se abre la pestaña o cuando alguien da «Revisar ahora». Manda
`connectionsStatus` (en `core/asyncapi.yaml`) solo a las páginas con token.

## Las dos oficinas

Se configuran en `~/.pixel-agents/mando.json`; el tablero solo las lee:

```json
{
  "ajustes": {
    "estaOficina": "Windows",
    "otraOficina": { "nombre": "Mac", "host": "192.168.1.20", "puerto": 3100 },
    "arranque": "manual"
  }
}
```

- Sin `otraOficina`, todo lo de la otra oficina sale «sin configurar».
- El botón «esta» marca dónde estás.
- El botón de la otra oficina abre su dirección, nunca con el token. Si la otra no contesta, el botón queda apagado
  y dice por qué.
- `arranque: "manual"` quiere decir que la oficina se abre a mano a propósito. Sin eso, la falta de arranque
  automático sale en amarillo.

## Archivos

- `server/connectionsFeature.ts`: junta, revisa y manda el tablero, y sirve la ruta de salud.
- `server/tablero.ts`: arma las piezas y sus grupos.
- `server/comprobaciones.ts`: las revisiones reales.
- `guia/guias.ts`: la guía de cada pieza. Los números de paso coinciden con los que marca el servidor.
- `webview/TableroVista.tsx`: la pestaña del HQ.
- `webview/rackFurniture.ts`: prende los focos del rack.
- `webview/consolaFurniture.ts`: pinta los números y los botones de la consola.
- `arte/armar.py`: dibuja `CONNECTIONS_RACK` y `CONNECTIONS_CONSOLE`.
- `arte/sacar-del-sotano.cjs`: quita el rack viejo del Sótano de un layout guardado. Se corre a mano:
  `node features/conexiones/arte/sacar-del-sotano.cjs <layout.json>`.
