# ITMAMOVIL · App de ITMA Academy (Android y PWA)

App para alumnos. Es la misma plataforma de clases de la web ([ClasesITMA2](https://github.com/indicesteammasteracademy-pixel/ClasesITMA2)), con menú lateral y sin las herramientas del profesor.

## Cómo está armada

**Archivos que comparte con la web.** No se editan aquí: se copian solos desde ClasesITMA2.

| Archivo | Para qué |
|---|---|
| `www/app.js` | toda la lógica: login, clases, progreso, preguntas, perfil |
| `www/styles.css` | estilos generales |
| `www/fondo-trading.jpg`, `www/logo-web.jpg` | imágenes del login |

**Archivos propios de la app.** Estos sí se editan aquí.

| Archivo | Para qué |
|---|---|
| `www/index.html` | igual al de la web, más el menú lateral y las etiquetas de app |
| `www/mobile.css` | diseño móvil y menú lateral (va antes de `styles.css`) |
| `www/mobile-extra.css` | ajustes que tienen que ir después de `styles.css` |
| `www/menu-movil.js` | abre y cierra el menú, muestra nombre, correo y foto |
| `www/mobile-mode.js` | oculta el acceso y los paneles del profesor |
| `www/service-worker.js`, `www/manifest.webmanifest` | instalación como PWA |
| `www/notificaciones.js`, `www/firebase-config.js` | notificaciones push de señales |
| `www/senales.js`, `www/senales.css`, `www/bot-avatar.jpg` | chat de señales del bot (como el canal de Telegram) |

`app.js` sabe que está en la app porque `index.html` define `window.ITMA_MOBILE_APP = true`. Con eso oculta el acceso de profesor y avisa al menú quién está conectado (evento `itma:usuario`).

## Flujos de GitHub Actions

- **Sincronizar contenido web con ITMA móvil**: corre cada día a las 5:00 a. m. (hora de Colombia) o a mano desde **Actions → Run workflow**. Copia los archivos compartidos y **comprueba que `app.js` funcione con el `index.html` de la app**. Si la web agregó un botón o campo que la app no tiene, se detiene sin publicar y dice qué falta. Así la app nunca queda rota.
- **Deploy ITMA Academy PWA**: publica `www/` en GitHub Pages cuando hay un push a `main` o cuando termina bien la sincronización.
- **Build ITMA Academy Android APK**: compila el APK firmado y lo sube a Drive. Corre a mano o cuando cambian `capacitor.config.json`, `package.json`, los íconos o el propio flujo. Los cambios de `www/` no necesitan APK nuevo, porque la app carga la página publicada (`server.url`).

## Si cambias algo en la web

1. Sube el cambio a ClasesITMA2.
2. En este repositorio, abre **Actions → Sincronizar contenido web con ITMA móvil → Run workflow** (o espera a la del día siguiente).
3. Si falla por compatibilidad, copia al `www/index.html` de la app los elementos que indica el error, desde el `index.html` de la web.

## Notificaciones push de señales

- El alumno las activa con el aviso que le aparece al entrar o desde el menú (🔔 *Notificaciones de señales*). Su celular queda registrado en el Apps Script con su sesión.
- **Android (APK):** usa el plugin nativo `@capacitor-firebase/messaging`. Necesita el archivo `google-services.json` en la **raíz** de este repositorio; el flujo del APK lo copia solo.
- **iPhone (PWA):** usa Firebase web dentro de `service-worker.js`. Funciona desde iOS 16.4 y solo si la app se agregó a la pantalla de inicio. Necesita los datos de `www/firebase-config.js`.
- **El bot** publica con una sola petición al Apps Script (`senalPublicar` con `notificar: true`) y el Apps Script envía la notificación: ver `GUIA-BOT-NOTIFICACIONES.md`.
- Al cerrar sesión, el celular deja de recibir. Si se borra al alumno, también.

## Chat de señales

- Se abre desde el menú lateral (📈 *Señales en vivo*, con contador de señales sin leer) o al tocar una notificación (`#senales`).
- Muestra las últimas 100 señales que el bot publica con `senalPublicar` (ver `GUIA-BOT-NOTIFICACIONES.md`), con la hora de Colombia.
- El mensaje fijado se edita en la web: panel del profesor → *Canal de señales · mensaje fijado*.
- Publican el bot y los administradores (alumnos con rol admin desde la app, y el profesor desde el panel de la web). Los administradores también pueden borrar mensajes con 🗑. Los demás alumnos solo leen.
- Las notificaciones las envía el Apps Script con la cuenta de servicio de Firebase guardada con `guardarCuentaServicio`.
- Se actualiza cada 15 s con el chat abierto y cada minuto con el chat cerrado (para el contador).
