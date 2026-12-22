# API de centros Sunbiotan (solo lectura)

## Qué es

Un endpoint HTTP que devuelve la **lista completa de centros de Sunbiotan**, activos e inactivos, con sus datos de ubicación, contacto y estado.

- Es **solo lectura**: no permite crear, modificar ni borrar centros.
- **No hay webhooks ni avisos**. Sunbiotan no avisa cuando un centro cambia. Tu sistema consulta el endpoint cuando quiera ver o actualizar los datos, por ejemplo con una tarea programada.
- Cada respuesta trae **todos** los centros. No hay paginación ni filtros.

## URL

```
GET https://sunbiotan.pt/api/v1/centros
```

- Llamá siempre a **esa URL exacta**: `https`, sin `www`, sin barra final y sin parámetros.
- Si recibís una redirección (301 o 308), usá la URL final como URL fija. Algunos clientes HTTP pierden la cabecera `Authorization` al seguir una redirección, y la llamada termina en 401.
- No hace falta prefijo de idioma ni cookies.

## Autenticación

Cada petición lleva la clave en la cabecera `Authorization` con el esquema `Bearer`:

```
Authorization: Bearer <CLAVE>
```

- Es la única forma aceptada. La clave **no** se acepta por query string (`?key=...`) ni en otra cabecera.
- La palabra `Bearer` puede ir en mayúsculas o minúsculas. Entre `Bearer` y la clave va un espacio.

Reglas de uso de la clave:

- Guardala en una **variable de entorno de tu backend**, con el nombre que quieras (en los ejemplos, `SUNBIOTAN_API_KEY`).
- Llamá al endpoint **solo desde el servidor**. Nunca desde el navegador, una app móvil ni el código del frontend: cualquiera podría leer la clave.
- No la incluyas en repositorios de código, en prompts de herramientas de IA, en logs, en mensajes de error ni en capturas de pantalla.
- Si creés que se filtró, avisá a la persona de contacto (ver [Contacto](#contacto)) para que la reemplace. La clave anterior deja de funcionar cuando se reemplaza.

## Ejemplos de llamada

**curl**

```bash
curl -sS https://sunbiotan.pt/api/v1/centros \
  -H "Authorization: Bearer $SUNBIOTAN_API_KEY"
```

**Node.js (18 o superior, `fetch` nativo)**

```js
const res = await fetch('https://sunbiotan.pt/api/v1/centros', {
  headers: { Authorization: `Bearer ${process.env.SUNBIOTAN_API_KEY}` },
  redirect: 'manual', // una redirección es un error de configuración: ver «URL»
});

if (res.status === 429) {
  const wait = Number(res.headers.get('Retry-After') ?? 60);
  throw new Error(`Límite alcanzado, reintentar en ${wait} s`);
}
if (!res.ok) throw new Error(`Error ${res.status}`);

const { count, generated_at, centers } = await res.json();
```

**Python (`requests`)**

```python
import os, requests

res = requests.get(
    "https://sunbiotan.pt/api/v1/centros",
    headers={"Authorization": f"Bearer {os.environ['SUNBIOTAN_API_KEY']}"},
    allow_redirects=False,
    timeout=15,
)
res.raise_for_status()
data = res.json()
```

## Respuesta correcta (200)

Cuerpo JSON con tres campos:

- `count` (número): cuántos elementos tiene `centers`.
- `generated_at` (string): momento en que se generó la respuesta, en ISO 8601 y UTC.
- `centers` (array): todos los centros, **ordenados por `name`** de forma ascendente.

**Ejemplo.** El centro es ficticio: los datos son inventados y no corresponden a ningún centro real.

```json
{
  "count": 1,
  "generated_at": "2026-12-21T10:15:00.000Z",
  "centers": [
    {
      "id": "00000000-0000-4000-8000-000000000001",
      "name": "EJEMPLO — Centro Ficticio",
      "slug": "ejemplo-centro-ficticio",
      "address": "Rua de Exemplo, 1",
      "city": "Lisboa",
      "state": null,
      "postal_code": "0000-000",
      "country": "Portugal",
      "lat": 38.7,
      "lng": -9.1,
      "phone": "+351 000 000 000",
      "whatsapp": "+351 000 000 000",
      "whatsapp_same_as_phone": true,
      "instagram": "ejemplo_ficticio",
      "email": "ejemplo@example.com",
      "website": "https://example.com",
      "facebook": null,
      "active": true,
      "featured": false,
      "schedule": {
        "monday": ["09:30-18:30"],
        "tuesday": ["09:30-18:30"],
        "wednesday": ["09:30-18:30"],
        "thursday": ["09:30-18:30"],
        "friday": ["09:30-18:30"]
      },
      "description": "Texto de ejemplo.",
      "created_at": "2026-01-01T09:00:00+00:00",
      "updated_at": "2026-01-01T09:00:00+00:00"
    }
  ]
}
```

### Campos de cada centro

Los valores llegan **tal como están guardados**, sin transformar. La respuesta no incluye la imagen del centro.

| Campo | Tipo | ¿Puede ser `null`? | Significado |
|---|---|---|---|
| `id` | string (UUID) | No | Identificador estable del centro. Usalo como clave para sincronizar. |
| `name` | string | No | Nombre del centro. |
| `slug` | string | Sí | Identificador legible. Puede cambiar: no lo uses como clave. |
| `address` | string | Sí | Dirección. |
| `city` | string | Sí | Ciudad. |
| `state` | string | Sí | Distrito, provincia o región. |
| `postal_code` | string | Sí | Código postal, como texto (no como número). |
| `country` | string | Sí | País. |
| `lat` | number | Sí | Latitud en grados decimales, con cantidad variable de decimales; por ejemplo `38.7223`. |
| `lng` | number | Sí | Longitud en grados decimales, con cantidad variable de decimales; por ejemplo `-9.1393`. |
| `phone` | string | Sí | Teléfono, en el formato en que se cargó. |
| `whatsapp` | string | Sí | Número de WhatsApp. Puede ser `null` aunque `phone` tenga valor: en ese caso, mirá `whatsapp_same_as_phone`. |
| `whatsapp_same_as_phone` | boolean | Sí | `true` si el WhatsApp es el mismo número que el teléfono (`phone`), es decir, si el teléfono sirve también para WhatsApp. |
| `instagram` | string | Sí | Usuario de Instagram, sin `@`. |
| `email` | string | Sí | Email de contacto del centro. |
| `website` | string | Sí | Sitio web. |
| `facebook` | string | Sí | Página de Facebook. |
| `active` | boolean | Sí | `false` = centro oculto en el mapa público de sunbiotan.pt. `true` = visible. |
| `featured` | boolean | Sí | `true` = centro destacado. |
| `schedule` | objeto JSON | Sí | Horario semanal (ver [Formato de `schedule`](#formato-de-schedule)). `null` cuando el centro no tiene horario cargado. |
| `description` | string | Sí | Descripción libre. |
| `created_at` | string (ISO 8601, UTC) | Sí | Fecha de alta. |
| `updated_at` | string (ISO 8601, UTC) | Sí | Fecha de última modificación. **No es fiable**: solo se actualiza cuando el centro se edita a mano en el panel. No la uses para detectar cambios. |

### Formato de `schedule`

Es un objeto JSON cuyas claves son los días de la semana en inglés y en minúscula: `monday`, `tuesday`, `wednesday`, `thursday`, `friday`, `saturday`, `sunday`. Cada valor es una lista de tramos horarios con el formato `"HH:MM-HH:MM"` (24 horas). Por ejemplo:

```json
{ "monday": ["09:30-18:30"], "tuesday": ["09:30-14:00", "16:00-20:00"] }
```

- Puede ser `null` cuando el centro no tiene horario cargado.
- No hay garantía de que estén todos los días, ni de cómo se representa un día cerrado: puede faltar la clave o venir una lista vacía.
- Tratá un día ausente o con lista vacía como "sin horario / cerrado", sin que tu sistema falle.

## Calidad de los datos

Los datos se entregan tal como están guardados en la base del sitio. Algunos campos pueden venir vacíos (`null`) o sin verificar, por ejemplo `slug`, los horarios o el código postal. Se corrigen desde el panel de administración de Sunbiotan. Validá lo que recibas y no asumas que todo campo opcional está completo.

## Mantener los datos al día

- Cada consulta devuelve la **lista completa**: comparala con tu copia.
- Usá `id` como identificador estable. No uses `name` ni `slug` como clave: pueden cambiar.
- Los centros eliminados **desaparecen de la lista** (se borran físicamente; no hay marca de "eliminado"). Un centro que estaba en tu copia y ya no aparece se trata como eliminado.
- Un centro con `active: false` sigue existiendo, pero está oculto en el mapa público. Si no querés mostrarlo, filtralo en tu sistema.
- Para saber qué cambió, compará los campos con tu copia. No te fíes de `updated_at`.

## Errores

Todas las respuestas de error son JSON con la forma `{ "error": "<código>" }`.

| Status | `error` | Qué significa | Qué hacer |
|---|---|---|---|
| 401 | `unauthenticated` | Falta la cabecera `Authorization`, el esquema no es `Bearer` o la clave no es válida. Incluye la cabecera `WWW-Authenticate: Bearer`. | Revisar la clave y la cabecera. No reintentar en bucle: los intentos fallidos repetidos se bloquean (ver [Límites](#límites)). |
| 429 | `rate_limited` | Se superó un límite. Incluye la cabecera `Retry-After`, en segundos. | Esperar los segundos de `Retry-After` y reintentar. |
| 500 | `server` | Error interno al leer los datos. | Reintentar más tarde, con espera creciente. Si persiste, avisar al contacto. |
| 503 | `not_configured` | El endpoint no está habilitado en el servidor. | Avisar al contacto. Reintentar no lo soluciona. |

## Límites

- **Con clave válida:** hasta **30 peticiones por minuto**.
- **Recomendado:** como máximo **una consulta por minuto**, y guardar una copia de los centros en tu propia base de datos. Tu sistema debe leer de esa copia, no llamar al endpoint en cada visita o petición de tus usuarios.
- **Intentos fallidos:** después de **10 intentos con clave inválida o ausente en 10 minutos** desde la misma conexión, las siguientes peticiones reciben 429 durante el tiempo que indica `Retry-After`.

## Caché

Las respuestas llevan `Cache-Control: private, no-store`. No las guardes en cachés compartidas ni CDNs. Los datos entre consultas se guardan en tu propia base (ver [Límites](#límites)).

## Contacto

Responsable técnico del sitio: **Nicolás López (FlowdeX)**.

Avisale para pedir o reemplazar la clave (también si creés que se filtró), si recibís un 503 o errores 500 persistentes, o ante cualquier problema con la API. Indicá la hora aproximada de la llamada y el status recibido. **Nunca envíes la clave en el mensaje.**
