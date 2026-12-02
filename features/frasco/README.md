# Frasco de citas (feature opcional)

Una sala acogedora en el piso Personal para no perder las ideas de citas: un **frasco** con papelitos (ideas), un
**corcho de recuerdos** con polaroids de las citas hechas y un **calendario digital** de cuenta atrás. El panel se
abre con un clic en el frasco, el corcho o el calendario, y solo con la llave de la oficina.

Los datos son personales: viven solo en `~/.pixel-agents/frasco.json` y `~/.pixel-agents/frasco/` (fotos), con
permisos 0600, y nunca van al repo. Lo único que sale de la PC son las citas que el dueño aprueba como `Salida: …` en
el calendario compartido.

## Formato de `frasco.json` (versión 1)

Un solo archivo JSON, en UTF-8. Las llaves van en español. Las fechas sin hora van como `AAAA-MM-DD` y las que llevan
hora van en ISO 8601 con zona (`2026-12-05T13:00:00-06:00`). Cada registro tiene un `id` de texto, único dentro de
su lista y que nunca cambia, y un `actualizado` (ISO), para sincronizar con otra copia (la app del celular) quedándose
con el más nuevo. Lo que no se sabe va en `null`. Un lector debe ignorar llaves que no conozca y conservarlas.

### Raíz

| Llave | Tipo | Qué es |
| --- | --- | --- |
| `version` | `1` | Versión del formato. |
| `ajustes` | objeto | Ver abajo. |
| `ideas` | lista de **idea** | Los papelitos del frasco. |
| `citas` | lista de **cita** | Citas propuestas, aprobadas, hechas y calificadas. |
| `fechas` | lista de **fecha importante** | Aniversarios, cumpleaños, etc. |
| `recuerdos` | lista de **recuerdo** | Las polaroids del corcho. |
| `avisos` | lista de **aviso** | Avisos calculados para el dueño. |
| `pasadas` | lista de **pasada** | Bitácora de las lecturas de ideas (las 30 más recientes). |
| `fechasIgnoradas` | lista de texto (opcional) | Ids de eventos de calendario cuya fecha importante se borró en el panel: la oficina no la vuelve a leer. Solo la escribe el servidor. |

### `ajustes`

| Llave | Tipo | Por defecto | Qué es |
| --- | --- | --- | --- |
| `contacto` | texto o `null` | `null` | Nombre de la conversación de donde salen las ideas (lo escribe el dueño). |
| `calendarioCitas` | texto | `"Nosotros"` | Calendario compartido donde van las citas aprobadas. |
| `calendariosFechas` | lista de texto | `["Nosotros", "primary"]` | Calendarios de donde se leen las fechas importantes. |
| `prefijoCita` | texto | `"Salida:"` | Primera palabra del título de una cita en el calendario. |
| `horaAvisos` | `"HH:MM"` | `"13:00"` | Hora de los avisos del día. |
| `zonaHoraria` | texto IANA | `"America/Mexico_City"` | Zona de `horaAvisos`. |
| `diasEntreCitas` | número | `14` | Cada cuántos días toca cita. |
| `diaCita` | 0-6 | `5` | Día de la semana en que se revisa si ya hay cita (0 domingo, 5 viernes). |
| `diasAntesFecha` | lista de números | `[14, 3, 1]` | Con cuántos días de anticipación se avisa de una fecha importante. |

### idea

| Llave | Tipo | Qué es |
| --- | --- | --- |
| `id` | texto | |
| `link` | texto o `null` | Link del video o la página. Sirve para no repetir ideas. |
| `titulo` | texto | Título (del oEmbed del video, o escrito a mano). |
| `autor` | texto o `null` | Quién publicó el video. |
| `origen` | `"pasada"` · `"compartido"` · `"manual"` | La lectura diaria, compartida desde el celular o escrita a mano. |
| `llego` | `AAAA-MM-DD` | Día en que llegó la idea (el día en que se mandó el video, si se sabe). |
| `esCita` | `"si"` · `"no"` · `"revisar"` | Si es idea de cita. Lo dudoso queda en `"revisar"` hasta que el dueño decida. |
| `lugar` | texto o `null` | Dónde (un lugar, una zona o `"casa"`). |
| `tipo` | texto o `null` | Comida, cafe, aire libre, cultura, en casa, viaje, actividad, detalle… (texto libre). |
| `precio` | `"$"` · `"$$"` · `"$$$"` · `"gratis"` o `null` | Precio aproximado. |
| `porQue` | texto o `null` | Por qué se clasificó así (una línea). |
| `estado` | `"vigente"` · `"archivada"` · `"usada"` | Solo las vigentes con `esCita: "si"` salen al sacar papelito. |
| `nota` | texto o `null` | Nota del dueño. |
| `actualizado` | ISO | |

### cita

Una cita avanza `propuesta → aprobada → hecha → calificada`. Al aprobarla se puede crear su evento `Salida: …` en el
calendario compartido, siempre después de que el dueño vea el texto y diga que sí.

| Llave | Tipo | Qué es |
| --- | --- | --- |
| `id` | texto | |
| `ideaId` | texto o `null` | La idea de origen (el papelito). |
| `titulo` | texto | Lo que irá después de `Salida:`. |
| `estado` | `"propuesta"` · `"aprobada"` · `"hecha"` · `"calificada"` · `"cancelada"` | |
| `fecha` | `AAAA-MM-DD` o `null` | Día de la cita. |
| `hora` | `"HH:MM"` o `null` | |
| `lugar` | texto o `null` | |
| `eventoId` | texto o `null` | Id del evento en el calendario compartido, si se creó. |
| `estrellas` | 1-5 o `null` | Calificación después de la cita. |
| `nota` | texto o `null` | Qué tal estuvo. |
| `foto` | texto o `null` | Nombre de archivo dentro de `~/.pixel-agents/frasco/fotos/`. |
| `pasos` | objeto | Cuándo pasó cada estado: `{ "propuesta": ISO, "aprobada": ISO, … }`. |
| `actualizado` | ISO | |

### fecha importante

| Llave | Tipo | Qué es |
| --- | --- | --- |
| `id` | texto | |
| `que` | texto | Aniversario, cumpleaños… |
| `fecha` | `AAAA-MM-DD` | La fecha (la primera vez, si se repite). |
| `repite` | `"anual"` · `"mensual"` · `"no"` | |
| `confirmada` | sí/no | Solo las confirmadas por el dueño dan avisos. Las que se leen del calendario llegan sin confirmar. |
| `origen` | `"calendario"` · `"manual"` | |
| `eventoId` | texto o `null` | Evento de donde se leyó, para no repetirla. |
| `nota` | texto o `null` | Ideas para prepararla. |
| `actualizado` | ISO | |

### recuerdo (polaroid)

| Llave | Tipo | Qué es |
| --- | --- | --- |
| `id` | texto | |
| `citaId` | texto o `null` | La cita de la que salió, si hay. |
| `fecha` | `AAAA-MM-DD` | Lo que se escribe abajo de la polaroid. |
| `pie` | texto | Pie de foto corto. |
| `foto` | texto o `null` | Nombre de archivo dentro de `~/.pixel-agents/frasco/fotos/`. Sin foto se dibuja un corazón. |
| `actualizado` | ISO | |

### aviso

Los calcula la oficina a la `horaAvisos`. Solo los ve el dueño (en el cuarto y en la app del celular).

| Llave | Tipo | Qué es |
| --- | --- | --- |
| `id` | texto | Se arma con el tipo y el día (`cita-2026-12-04`), así no se repite el mismo aviso. |
| `tipo` | `"cita"` · `"detallito"` · `"fecha"` · `"resumen"` | Toca cita; un detallito de la semana; una fecha importante se acerca; resumen del frasco. |
| `cuando` | ISO | Cuándo se debe mostrar. |
| `texto` | texto | Lo que dice el aviso. |
| `ideaId` | texto o `null` | El papelito que sugiere (aviso de cita). |
| `fechaId` | texto o `null` | La fecha importante (aviso de fecha). |
| `visto` | ISO o `null` | Cuándo lo vio el dueño. |

### pasada

| Llave | Tipo | Qué es |
| --- | --- | --- |
| `cuando` | ISO | Cuándo corrió (o debió correr). |
| `resultado` | `"ok"` · `"no-corrio"` | `no-corrio` si no había navegador conectado, por ejemplo. |
| `nuevas` | número | Ideas nuevas que agregó. |
| `motivo` | texto o `null` | Por qué no corrió. |

### Ejemplo (datos inventados)

```json
{
  "version": 1,
  "ajustes": {
    "contacto": "Ejemplo",
    "calendarioCitas": "Nosotros",
    "calendariosFechas": ["Nosotros", "primary"],
    "prefijoCita": "Salida:",
    "horaAvisos": "13:00",
    "zonaHoraria": "America/Mexico_City",
    "diasEntreCitas": 14,
    "diaCita": 5,
    "diasAntesFecha": [14, 3, 1]
  },
  "ideas": [
    {
      "id": "i-7f3a",
      "link": "https://ejemplo.com/video/1234567890",
      "titulo": "Picnic al atardecer con fondue de chocolate",
      "autor": "@ejemplo",
      "origen": "pasada",
      "llego": "2026-11-28",
      "esCita": "si",
      "lugar": "un parque",
      "tipo": "aire libre",
      "precio": "$",
      "porQue": "Plan para dos con lugar y actividad claros",
      "estado": "vigente",
      "nota": null,
      "actualizado": "2026-11-28T11:04:00-06:00"
    },
    {
      "id": "i-91c2",
      "link": "https://ejemplo.com/video/9876543210",
      "titulo": "Receta de pan de elote",
      "autor": "@otra.cuenta",
      "origen": "pasada",
      "llego": "2026-11-29",
      "esCita": "revisar",
      "lugar": "casa",
      "tipo": "en casa",
      "precio": "$",
      "porQue": "Puede ser cita de cocinar juntos o solo una receta",
      "estado": "vigente",
      "nota": null,
      "actualizado": "2026-11-29T11:02:00-06:00"
    }
  ],
  "citas": [
    {
      "id": "c-20a1",
      "ideaId": "i-0b5e",
      "titulo": "Cena de ramen en el centro",
      "estado": "calificada",
      "fecha": "2026-11-15",
      "hora": "19:30",
      "lugar": "el centro",
      "eventoId": "evento-inventado-01",
      "estrellas": 5,
      "nota": "Repetir, pedir el picante",
      "foto": "c-20a1.jpg",
      "pasos": {
        "propuesta": "2026-11-10T13:00:00-06:00",
        "aprobada": "2026-11-10T13:20:00-06:00",
        "hecha": "2026-11-15T23:00:00-06:00",
        "calificada": "2026-11-16T10:00:00-06:00"
      },
      "actualizado": "2026-11-16T10:00:00-06:00"
    }
  ],
  "fechas": [
    {
      "id": "f-aniv",
      "que": "Aniversario",
      "fecha": "2020-03-14",
      "repite": "anual",
      "confirmada": true,
      "origen": "calendario",
      "eventoId": "evento-inventado-02",
      "nota": null,
      "actualizado": "2026-12-01T13:00:00-06:00"
    }
  ],
  "recuerdos": [
    {
      "id": "r-20a1",
      "citaId": "c-20a1",
      "fecha": "2026-11-15",
      "pie": "Ramen",
      "foto": "c-20a1.jpg",
      "actualizado": "2026-11-16T10:00:00-06:00"
    }
  ],
  "avisos": [
    {
      "id": "cita-2026-12-04",
      "tipo": "cita",
      "cuando": "2026-12-04T13:00:00-06:00",
      "texto": "Toca cita y no hay Salida: esta semana. ¿Qué tal el papelito «Picnic al atardecer con fondue de chocolate»?",
      "ideaId": "i-7f3a",
      "fechaId": null,
      "visto": null
    }
  ],
  "pasadas": [
    { "cuando": "2026-12-02T11:00:00-06:00", "resultado": "ok", "nuevas": 2, "motivo": null }
  ]
}
```

Un archivo vacío válido es `{ "version": 1, "ideas": [], "citas": [], "fechas": [], "recuerdos": [], "avisos": [], "pasadas": [] }`
(los `ajustes` que faltan toman su valor por defecto).
