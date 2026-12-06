/* Notificaciones push de señales (Firebase Cloud Messaging).
   - Android (APK): plugin nativo @capacitor-firebase/messaging + google-services.json
   - iPhone (PWA):  Firebase web + service-worker.js (iOS 16.4 o superior, app agregada
                    a la pantalla de inicio)
   El celular se registra en el Apps Script con la sesión del alumno; el bot pide
   esa lista y envía la señal. Al cerrar sesión, el celular deja de recibir. */
(function () {
  "use strict";
  if (!window.ITMA_MOBILE_APP) return;

  const FB_VERSION = "10.14.1";
  const $ = id => document.getElementById(id);
  const cap = window.Capacitor;
  const nativo = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const fb = self.ITMA_FIREBASE || {};
  const webConfigurado = !!(fb.config && fb.vapidKey && fb.config.apiKey && fb.config.apiKey.indexOf("PEGA") !== 0);
  const esIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const instalada = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const webSoporta = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

  let sesion = "";       // token de sesión del alumno conectado
  let nativePlugin = null;
  let webMessaging = null;

  const leer = k => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };
  const guardar = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} };

  async function api(body) {
    if (!window.ITMA_API) throw new Error("sin API");
    const r = await fetch(window.ITMA_API, { method: "POST", body: JSON.stringify(body) });
    return r.json();
  }

  // ---------- Estado ----------
  function permisoActual() {
    if (nativo) return leer("itma_push_token") ? "granted" : "default";
    if (!webSoporta) return "unsupported";
    return Notification.permission; // "granted" | "denied" | "default"
  }

  function disponible() {
    if (nativo) return true;
    return webConfigurado && webSoporta && (!esIOS || instalada);
  }

  // ---------- Interfaz ----------
  function pintarMenu() {
    const b = $("menuNotif");
    if (!b) return;
    const estado = $("menuNotifEstado");
    const p = permisoActual();
    b.hidden = !sesion || (!disponible() && !(esIOS && !instalada && webConfigurado));
    if (p === "granted" && leer("itma_push_token")) estado.textContent = "Activadas";
    else if (p === "denied") estado.textContent = "Bloqueadas";
    else if (esIOS && !instalada) estado.textContent = "Agrega la app al inicio";
    else estado.textContent = "Activar";
  }

  function quitarAviso() { const a = $("pushAviso"); if (a) a.remove(); }

  function mostrarAviso() {
    quitarAviso();
    if (!sesion) return;
    // En iPhone sin instalar, Safari no permite notificaciones: primero hay que agregar la app al inicio
    const necesitaInstalar = esIOS && !instalada && webConfigurado;
    if (!necesitaInstalar && (permisoActual() === "granted" || permisoActual() === "denied")) return;
    const pospuesto = Number(leer("itma_push_luego") || 0);
    if (Date.now() - pospuesto < 3 * 24 * 3600 * 1000) return; // "Ahora no" = 3 días sin insistir
    if (!disponible() && !necesitaInstalar) return;

    const a = document.createElement("div");
    a.id = "pushAviso";
    a.className = "push-aviso";
    a.setAttribute("role", "region");
    a.setAttribute("aria-label", "Notificaciones de señales");
    const t = document.createElement("div");
    t.className = "push-texto";
    const h = document.createElement("strong");
    h.textContent = "🔔 Recibe las señales al instante";
    const p = document.createElement("span");
    p.textContent = necesitaInstalar
      ? "En iPhone, primero agrega la app a tu pantalla de inicio: toca Compartir y luego «Añadir a pantalla de inicio». Después ábrela desde ahí."
      : "Te avisamos en el celular cada vez que salga una señal, como en Telegram.";
    t.appendChild(h); t.appendChild(p);
    a.appendChild(t);
    const acc = document.createElement("div");
    acc.className = "push-acciones";
    if (!necesitaInstalar) {
      const si = document.createElement("button");
      si.className = "btn main";
      si.textContent = "Activar";
      si.onclick = () => activar(true);
      acc.appendChild(si);
    }
    const no = document.createElement("button");
    no.className = "btn";
    no.textContent = necesitaInstalar ? "Entendido" : "Ahora no";
    no.onclick = () => { guardar("itma_push_luego", String(Date.now())); quitarAviso(); };
    acc.appendChild(no);
    a.appendChild(acc);
    const main = document.querySelector("main");
    if (main) main.insertBefore(a, main.firstChild);
  }

  function toast(titulo, cuerpo) {
    const v = document.createElement("div");
    v.className = "push-toast";
    v.setAttribute("role", "status");
    const h = document.createElement("strong");
    h.textContent = titulo || "ITMA Academy";
    const p = document.createElement("span");
    p.textContent = cuerpo || "";
    v.appendChild(h); v.appendChild(p);
    v.onclick = () => { v.remove(); document.dispatchEvent(new Event("itma:abrir-senales")); };
    document.body.appendChild(v);
    setTimeout(() => v.classList.add("visible"), 10);
    setTimeout(() => { v.classList.remove("visible"); setTimeout(() => v.remove(), 400); }, 7000);
  }

  // ---------- Firebase web (PWA) ----------
  function cargarScript(src) {
    return new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = src; s.onload = ok; s.onerror = () => fail(new Error("No se pudo cargar " + src));
      document.head.appendChild(s);
    });
  }

  async function iniciarWeb() {
    if (webMessaging) return webMessaging;
    if (!window.firebase || !window.firebase.messaging) {
      await cargarScript(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-app-compat.js`);
      await cargarScript(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-messaging-compat.js`);
    }
    if (!window.firebase.apps.length) window.firebase.initializeApp(fb.config);
    webMessaging = window.firebase.messaging();
    webMessaging.onMessage(m => {
      const n = (m && m.notification) || {};
      toast(n.title, n.body);
      document.dispatchEvent(new Event("itma:senal-recibida"));
    });
    return webMessaging;
  }

  async function tokenWeb(pedirPermiso) {
    if (pedirPermiso && Notification.permission === "default") {
      const r = await Notification.requestPermission(); // en iPhone solo funciona al tocar un botón
      if (r !== "granted") return "";
    }
    if (Notification.permission !== "granted") return "";
    const m = await iniciarWeb();
    const reg = await navigator.serviceWorker.ready;
    return await m.getToken({ vapidKey: fb.vapidKey, serviceWorkerRegistration: reg });
  }

  // ---------- Firebase nativo (APK Android) ----------
  async function iniciarNativo() {
    if (nativePlugin) return nativePlugin;
    if (!cap.isPluginAvailable || !cap.isPluginAvailable("FirebaseMessaging")) {
      throw new Error("Esta versión de la app no trae notificaciones. Instala la app actualizada (APK nuevo).");
    }
    // La app carga la página publicada, así que no trae @capacitor/core empaquetado:
    // el módulo nativo se usa desde Capacitor.Plugins (registerPlugin solo existe si se empaqueta core)
    nativePlugin = (cap.Plugins && cap.Plugins.FirebaseMessaging) ||
      (typeof cap.registerPlugin === "function" ? cap.registerPlugin("FirebaseMessaging") : null);
    if (!nativePlugin) throw new Error("No se encontró el módulo de notificaciones en la app.");
    await nativePlugin.addListener("tokenReceived", e => { if (e && e.token) registrar(e.token); });
    await nativePlugin.addListener("notificationReceived", e => {
      const n = (e && e.notification) || {};
      toast(n.title, n.body); // con la app abierta Android no muestra la notificación del sistema
      document.dispatchEvent(new Event("itma:senal-recibida"));
    });
    // Tocó la notificación con la app cerrada o en segundo plano: abre el chat de señales
    await nativePlugin.addListener("notificationActionPerformed", () => {
      document.dispatchEvent(new Event("itma:abrir-senales"));
    });
    return nativePlugin;
  }

  async function tokenNativo(pedirPermiso) {
    const plugin = await iniciarNativo();
    let permiso = await plugin.checkPermissions();
    if (permiso.receive !== "granted" && pedirPermiso) permiso = await plugin.requestPermissions();
    if (permiso.receive !== "granted") return "";
    const r = await plugin.getToken();
    return (r && r.token) || "";
  }

  // ---------- Registro en el Apps Script ----------
  async function registrar(pushToken) {
    if (!sesion || !pushToken) return false;
    const r = await api({ action: "pushRegistrar", token: sesion, pushToken, plataforma: nativo ? "android" : (esIOS ? "ios" : "web") });
    if (r && r.ok) { guardar("itma_push_token", pushToken); return true; }
    return false;
  }

  async function activar(pedirPermiso) {
    if (!sesion) return;
    try {
      const pushToken = nativo ? await tokenNativo(pedirPermiso) : await tokenWeb(pedirPermiso);
      if (pushToken) {
        await registrar(pushToken);
        if (pedirPermiso) toast("🔔 Notificaciones activadas", "Te llegará un aviso con cada señal.");
      } else if (pedirPermiso) {
        toast("Notificaciones bloqueadas", "Actívalas en los ajustes del teléfono para recibir las señales.");
      }
    } catch (e) {
      console.warn("ITMA: no se pudieron activar las notificaciones:", e);
      // Se muestra el motivo real para poder diagnosticar
      const motivo = String((e && (e.message || e.code)) || e || "").slice(0, 160);
      if (pedirPermiso) toast("No se pudieron activar", motivo || "Revisa tu internet e inténtalo de nuevo.");
    }
    quitarAviso();
    pintarMenu();
  }

  async function desactivarEnServidor(sesionAnterior) {
    const pushToken = leer("itma_push_token");
    if (!pushToken || !sesionAnterior) return;
    guardar("itma_push_token", "");
    try { await api({ action: "pushBorrar", token: sesionAnterior, pushToken }); } catch (e) {}
  }

  // ---------- Conexión con app.js ----------
  document.addEventListener("itma:usuario", e => {
    const u = e.detail || {};
    if (u.conectado) {
      const nueva = leer("itma_token");
      const cambio = nueva !== sesion;
      sesion = nueva;
      if (cambio) {
        // Si ya dio permiso antes, se registra sin preguntar (renueva el token)
        if (permisoActual() === "granted" || (nativo && leer("itma_push_token"))) activar(false);
        else mostrarAviso();
      }
    } else if (sesion) {
      const anterior = sesion;
      sesion = "";
      quitarAviso();
      desactivarEnServidor(anterior);
    }
    pintarMenu();
  });

  document.addEventListener("DOMContentLoaded", () => {
    const b = $("menuNotif");
    if (b) b.addEventListener("click", () => {
      if (esIOS && !instalada) {
        guardar("itma_push_luego", "");
        mostrarAviso();
      } else if (permisoActual() === "denied") {
        toast("Notificaciones bloqueadas", "Actívalas en los ajustes del teléfono para ITMA Academy.");
      } else {
        activar(true);
      }
    });
    pintarMenu();
  });
})();
