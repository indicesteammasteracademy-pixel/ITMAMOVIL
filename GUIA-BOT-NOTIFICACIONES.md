# Guía para el bot: enviar señales a la app (notificaciones push)

La app y el Apps Script ya están listos. Al bot solo le faltan dos cosas: **pedir la lista de celulares** y **enviar la señal con Firebase**.

## Lo que necesita el bot

| Dato | De dónde sale |
|---|---|
| Clave de cuenta de servicio (`.json`) | Firebase → ⚙️ Configuración del proyecto → **Cuentas de servicio** → *Generar nueva clave privada*. **Privada: no va a GitHub ni a ningún chat.** |
| URL del Apps Script | La misma `/exec` de la plataforma (constante `API` en `app.js`) |
| `BOT_SECRET` | La misma clave que se puso en Apps Script → Propiedades del script → `BOT_SECRET` (mínimo 24 caracteres) |
| Librería | `pip install firebase-admin` |

## 1. Pedir la lista de celulares

`POST` a la URL del Apps Script, con este cuerpo JSON:

```json
{ "action": "pushTokens", "botSecret": "<BOT_SECRET>" }
```

Respuesta: `{ "tokens": ["...", "..."] }`. Trae solo celulares de **alumnos que siguen registrados** y que activaron las notificaciones. Si un alumno se borra o cierra sesión, su celular sale de la lista.

> Apps Script responde con una redirección (302). `requests` y `urllib` la siguen solas.
> No hace falta pedir la lista en cada señal: con guardarla unos 10 minutos alcanza.

## 2. Enviar la señal

Con `firebase_admin.messaging.send_each_for_multicast`, en lotes de máximo **500** tokens. Formato recomendado:

```python
messaging.MulticastMessage(
    tokens=lote,
    notification=messaging.Notification(title="📈 Boom 1000 · COMPRA", body="Entrada 12450.5 · SL 12430 · TP 12490"),
    android=messaging.AndroidConfig(priority="high", ttl=900),                    # 15 min: después ya no sirve
    webpush=messaging.WebpushConfig(
        headers={"Urgency": "high", "TTL": "900"},
        fcm_options=messaging.WebpushFCMOptions(link="https://indicesteammasteracademy-pixel.github.io/ITMAMOVIL/"),
    ),
)
```

- Tiene que llevar **`notification`** (título y texto). Así el teléfono la muestra solo, aunque la app esté cerrada. En iPhone es obligatorio.
- El **TTL de 900 s** evita que una señal vieja llegue horas después a un celular que estaba apagado.

## 3. Avisar qué celulares ya no sirven

En la respuesta de Firebase, los envíos que fallen con `UnregisteredError` (app desinstalada o token vencido) se reportan así:

```json
{ "action": "pushInvalidos", "botSecret": "<BOT_SECRET>", "tokens": ["...", "..."] }
```

El Apps Script los borra y ya no vuelven a salir en la lista.

## Recomendaciones

- Envuelve el envío a la app en `try/except` para que, si falla Firebase o internet, **Telegram siga funcionando igual**.
- Las notificaciones salen solo mientras el bot esté prendido.
- Para probar: activa las notificaciones en tu celular desde el menú de la app (🔔 *Notificaciones de señales*), pide la lista y envía una señal de prueba.
