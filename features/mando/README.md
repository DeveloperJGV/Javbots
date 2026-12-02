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

Por ahora cada pestaña del panel solo dice qué va a tener.

## Archivos

- `arte/armar.py`: dibuja los muebles del piso (paleta arriba del archivo) en `assets/furniture/`.
  `python features/mando/arte/armar.py [muestra.png]`.
- `arte/plano.cjs`: arma el plano del piso en `planos/piso.json`. `node features/mando/arte/plano.cjs`.
- `server/`: declara el piso (`mando`, nivel 2, botón «HQ») y le manda a la página el nombre del guía.
- `webview/`: el panel, su store y qué abre cada pieza.

## Ajustes (`~/.pixel-agents/mando.json`)

Solo se lee; nunca va al repo. Sin archivo, todo usa sus valores de fábrica.

```json
{ "version": 1, "ajustes": { "guia": "Mando" } }
```

| Llave          | Qué es                                                                              | De fábrica |
| -------------- | ----------------------------------------------------------------------------------- | ---------- |
| `ajustes.guia` | Nombre del guía: título del panel y letrero al pasar el mouse (máx. 40 caracteres). | `Mando`    |
