# Guía para el bot: señales en la app (chat + notificaciones)

La app y el Apps Script ya están listos. **Por cada señal, el bot hace UNA petición** al Apps Script, además de mandarla a Telegram. El Apps Script la guarda en el chat de la app y envía la notificación a todos los alumnos.

El bot **no necesita Firebase**: ni la librería, ni la clave privada. Eso ya lo tiene el Apps Script.

## Lo que necesita el bot

| Dato | De dónde sale |
|---|---|
| URL del Apps Script | La misma `/exec` de la plataforma (constante `API` en `app.js`) |
| `BOT_SECRET` | En Apps Script: elegir la función **mostrarBotSecret** → ▶ Ejecutar → copiarla del registro. **Es privada.** |

## La petición

`POST` a la URL del Apps Script con este cuerpo JSON:

```json
{
  "action": "senalPublicar",
  "botSecret": "<BOT_SECRET>",
  "notificar": true,
  "senal": {
    "simbolo": "B 500 Idx.",
    "accion": "COMPRA",
    "entrada": "6032.5250",
    "sl": "6007.5250",
    "tp": "ABIERTO SEGÚN GESTIÓN",
    "fuerza": "1.21/1.20",
    "mercado": "Sintéticos",
    "hora": "2026-12-06 11:50:13 UTC"
  }
}
```

Respuesta: `{ "ok": true, "id": 15, "push": { "enviados": 42, "total": 45, "borrados": 3 } }`.

- **`notificar: true`** hace que el Apps Script mande la notificación. Llega así:
  **⚡ B 500 Idx. · COMPRA** / *Entrada 6032.5250 · SL 6007.5250 · Fuerza 1.21/1.20*
  Al tocarla se abre el chat de señales. Los celulares que ya no existen se borran solos.
- Son los mismos datos que manda a Telegram. **Envía los precios como texto** (`"6032.5250"`) para que no se pierdan los ceros del final.
- `accion`: `COMPRA` sale en verde y `VENTA` en rojo. `mercado`: `Sintéticos` u `Oro`.
- `fuerza` con formato `"1.21/1.20"` dibuja la barrita.
- `hora` va en UTC; la app la muestra en hora de Colombia. Si no se manda, se usa la hora de llegada.
- Un mensaje que no es señal (un resumen o un aviso) se manda solo con `"texto"` (admite saltos de línea), sin `simbolo`.

Apps Script responde con una redirección (302): `requests` y `urllib` la siguen solas.

### Ejemplo en Python

```python
import requests

APPS_SCRIPT_URL = "https://script.google.com/macros/s/.../exec"
BOT_SECRET = "..."  # mejor leerlo de una variable de entorno o un archivo que no se suba a GitHub

def enviar_a_app(senal: dict) -> None:
    """Publica la señal en el chat de la app y notifica a los alumnos. Nunca detiene al bot."""
    try:
        r = requests.post(APPS_SCRIPT_URL, json={
            "action": "senalPublicar", "botSecret": BOT_SECRET, "notificar": True, "senal": senal,
        }, timeout=30)
        print("App ITMA:", r.json())
    except Exception as e:
        print("App ITMA: no se pudo enviar:", e)  # Telegram sigue igual
```

Llámala justo después de enviar a Telegram, con los mismos datos.

## Lo que el bot NO tiene que hacer

- **El mensaje fijado** lo escriben los administradores desde el panel de la web.
- **Los mensajes de los administradores**: los escriben desde la app (alumnos con rol admin) o desde el panel de la web, y también notifican.
- **Borrar una señal equivocada**: los administradores lo hacen con la 🗑 del chat o desde el panel.

## Para tener en cuenta

- El chat guarda las **últimas 100** publicaciones.
- Las señales caducan a los **15 minutos**: un celular que estaba apagado no recibe una señal vieja horas después.
- Las señales solo salen mientras el bot esté prendido.
