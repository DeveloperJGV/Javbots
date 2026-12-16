# Humo y Estrellas

La bitácora del lounge de la azotea: las postales del tendedero, los frasquitos de la repisa y el cielo del mes. La
oficina **solo lee** el respaldo de la app; nunca lo cambia, ni crea la carpeta, ni la vigila.

| Pieza de la azotea             | Qué enseña                                                     | Un clic abre          |
| ------------------------------ | -------------------------------------------------------------- | --------------------- |
| Tendedero (`AZOTEA_TENDEDERO`) | Las 4 postales más nuevas, con su foto reducida a pixeles      | La lista de registros |
| Repisa (`AZOTEA_FRASQUITOS`)   | Los 10 frascos más nuevos: solo flores 420 y tabaco            | Solo los frasquitos   |
| Telescopio (`SENKU_TELESCOPE`) | La constelación del mes en el cielo: un registro, una estrella | Lo del mes            |
| Guirnaldas de la fogata        | Un foco prendido por cada registro del mes                     | (nada)                |

- **Sin archivo** el tendedero y la repisa están vacíos, el panel dice dónde va el respaldo, los foquitos prenden todos
  y el cielo trae sus constelaciones de siempre. Nunca hay registros de ejemplo.
- Con archivo y sin registros este mes, los foquitos quedan muy tenues (nunca a oscuras) y van las constelaciones de
  siempre.
- La constelación brilla más con más estrellas (las de 5 son doradas) y enseña hasta 31: los más nuevos del mes.
- **Estrella fugaz:** pasa de noche cuando llega un registro nuevo de 5 estrellas, y al abrir la oficina si hay uno de
  las últimas 24 horas. Si llega con el panel abierto, espera a que se cierre. El archivo se lee al abrir la página o el
  panel, no cuando cambia.

## El archivo

En `~/.pixel-agents/humo/` van `bitacora.json` y la carpeta `fotos/`, tal como los escribe el respaldo de la app. Se lee
al abrir la página y cada vez que se abre el panel.

```json
{
  "formato": 1,
  "registros": [
    {
      "id": "r1",
      "queEs": "Flor de ejemplo",
      "categoria": "420",
      "marca": "Marca inventada",
      "precioCentavos": 45000,
      "fechaMs": 1765900000000,
      "estrellas": 5,
      "resena": "Huele a pino.",
      "datosLibres": { "Humedad": "62 %" },
      "foto": { "original": "r1.jpg" },
      "lugar": { "nombre": "Tienda de prueba" },
      "extra": {
        "tipo": "cannabis",
        "forma": "FLOR",
        "cepa": "Ejemplo",
        "tipoCepa": "HIBRIDA",
        "thc": 20.5,
        "gramos": 3
      }
    }
  ],
  "categorias": [{ "id": "cat-cafe", "nombre": "Café", "icono": "GOTA" }]
}
```

- **Obligatorios:** `id`, `queEs`, `categoria` y `fechaMs` (milisegundos). Lo demás puede faltar.
- **`categoria`:** `420`, `vapes`, `tabaco`, `cremas`, `comida` o el `id` de una propia (`categorias`, con icono `HOJA`,
  `NUBE`, `FLAMA`, `GOTA`, `TACO` o `GENERICO`).
- **`precioCentavos`:** centavos de peso. Con `gramos`, la ficha saca también el precio por gramo.
- **`extra.tipo`:** `ninguno`, `cannabis` (`forma` FLOR, PRERROLADO, COMESTIBLE, EXTRACTO u OTRO; `cepa`, `tipoCepa`,
  `thc`, `cbd`, `gramos`, `efectos`, `sabores`) o `nicotina` (`sabor`, `nicotina`, `unidad`, `cantidad`, `recarga`).
- **Frasco o postal** no se guarda: es frasco si la categoría es `tabaco`, o `420` con forma `FLOR`.
- **`foto.original`:** un JPEG dentro de `fotos/`, con nombre de letras, números, guion y guion bajo.

## Qué se cuida

- Nada fuera de la carpeta: los nombres de foto se revisan y los enlaces se siguen antes de abrir; si salen, no se abren.
- `bitacora.json` hasta 8 MB y fotos hasta 16 MB que de verdad sean JPEG. Se enseñan los 1500 registros más nuevos.
- Cada campo se revisa y se recorta por separado. Un registro sin lo obligatorio se salta y el panel dice cuántos fueron.
- De los lugares solo sale el nombre: ni dirección ni coordenadas llegan a la página.
- Solo las páginas con el token de la oficina reciben la bitácora y las fotos (`/api/humo/fotos/<archivo>`).
- Un respaldo con `formato` mayor a 1 no se lee: el panel pide actualizar la oficina.

## Código

- `server/`: `humoData.ts` (lectura y revisión) y `humoFeature.ts` (mensajes `humoStatus` y `refreshHumo`, y las fotos).
- `webview/`: el panel (`HumoPanel`, `HumoFicha`, `HumoMes`), lo que se pinta sobre los muebles (`humoFurniture.ts`,
  `fotoPixeles.ts`), la constelación (`constelacion.ts`) y las cuentas (`humoText.ts`).
- El arte de los muebles está en `features/jardin/arte/azotea_humo.py`; el cielo y los foquitos, en
  `features/jardin/webview/`.
- Pruebas: `cd server && npx vitest run humo` y `cd webview-ui && npx vitest run humo`.
