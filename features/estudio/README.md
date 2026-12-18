# Estudio de video (feature opcional)

El cuarto del fondo de la planta baja es un estudio de youtuber. Cada pieza muestra un dato real de un proyecto de
videos que vive en esta computadora:

| Pieza               | Qué dice                                                                                                         | Clic                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Rótulo de neón      | El nombre del estudio (de los ajustes; «Estudio» por defecto) y los **videos terminados**                        | Panel, pestaña Videos     |
| Pantalla de edición | Una barra por etapa (en curso, pedido, listo) y un cabezal mientras algo está en curso                           | Panel, pestaña Videos     |
| Cámara              | **Grabaciones sin usar**: las de la carpeta de grabaciones que ningún corte nombra; el foco rojo parpadea si hay | Panel, pestaña Videos     |
| Aro de luz          | Prendido (con su luz) si hay algún encargo pedido o en curso; apagado si no                                      | Panel, pestaña Videos     |
| Micrófono           | **Preguntas abiertas** de los encargos; su anillo se prende si hay                                               | Panel, pestaña Pendientes |

Al pasar el ratón, cada pieza dice su número. El cuarto sigue siendo la zona de errores de la planta baja, y la bodega
se queda en él.

El muñeco del cuarto se viste a elección (un ropero) o con el disfraz de juegos del día, según las familias de cortinillas del catálogo de videos. Las reglas y el enchufe
están en el README de su carpeta, junto a su baile (en `webview-ui/src/office/`).

## Panel «Estudio»

Solo lee y no usa IA. La pestaña **Videos** muestra las cifras, lo que va en curso, los encargos por etapa y los videos
de cada carpeta de salida. La pestaña **Pendientes** muestra las preguntas abiertas de cada encargo y las casillas
abiertas del plan del proyecto (`PLAN.md`, `docs/PLAN.md` o `ia/PLAN.md`, igual que los proyectos del HQ). Cada una
tiene **Subir a la Lista**, que la manda a la lista del HQ con origen `proyecto:<carpeta>` y no la repite (lo que ya
está arriba dice «En la Lista»). El proyecto se lee al abrir el panel y con «Actualizar»; aparte de eso, solo una vez
al arrancar la oficina, para que las piezas tengan algo que mostrar.

## Ajustes: `~/.pixel-agents/estudio.json`

```json
{
  "ajustes": {
    "carpeta": "ruta del proyecto de videos",
    "grabaciones": "ruta de las grabaciones (opcional)",
    "rotulo": "Estudio",
    "canal": "nombre del canal (opcional, sale en el título del panel)",
    "encargos": "ia/encargos",
    "salida": "salida"
  }
}
```

Sin `carpeta`, el panel explica cómo ponerla y en Conexiones la fila «Carpeta del estudio» sale apagada. `encargos` y
`salida` son rutas dentro del proyecto. Una ruta absoluta o con `..` no se acepta y se usa la de siempre.

## Qué lee del proyecto

- **Encargos:** cada carpeta de `encargos` con un `ENCARGO.md` (o `ENCARGO-N.md`). La etapa depende de sus archivos:
  - **pedido** si solo tiene el encargo;
  - **en curso** si ya tiene un `INFORME*.md` pero su última línea `LISTO` (o `LISTO N`) no alcanza la versión más alta del encargo;
  - **listo** si sí la alcanza.
- **Preguntas:** en `PREGUNTAS*.md`, cuenta cada punto numerado de primer nivel que no diga «Contestada», «Respondida»,
  «Resuelta» o «Decidida», y cada casilla `- [ ]`. Ignora los bloques de código.
- **Videos terminados:** archivos de video (`mp4`, `mov`, `mkv`, `webm`, `avi`, `m4v`) bajo `salida`, hasta dos niveles,
  sin contar carpetas `descartadas`.
- **Grabaciones sin usar:** los videos de `grabaciones` (hasta dos niveles) cuyo nombre no aparece en ningún JSON de los
  encargos (por ejemplo, las `fuentes` de un guion de corte).

## Seguridad

Solo lee: nunca escribe en el proyecto ni en las grabaciones. No sigue enlaces ni uniones (ni carpetas ni archivos), y
no sale de la carpeta del proyecto. Lee hasta 200 encargos, 400 entradas por carpeta y 64 KB por texto. Si una carpeta
es más grande, recorta y lo dice en el panel. El estado, «Actualizar» y «Subir a la Lista» son solo para páginas con la
llave de la oficina.

## Arte y plano

- `arte/armar.py` dibuja las piezas por código. La paleta está arriba y las zonas que pinta la página están en
  `webview/constants.ts`.
- `arte/migrar.cjs <layout.json>` cambia un plano guardado de la planta baja:
  - quita del cuarto el cuadro de la pared y la utilería de bodega (el muñeco se queda);
  - pone las cinco piezas;
  - pinta el piso y renombra el área a «Estudio»;
  - deja copia en `.antes-estudio`.

  Migra solo un plano que todavía tenga el Sótano. Si al plano le falta el muñeco y su casilla está libre, lo regresa;
  en uno que ya tiene el estudio es lo único que cambia, con copia en `.antes-muneco`. Es idempotente y no se corre
  sola.
