/* Chat de señales del bot (solo lectura), como el canal de Telegram.
   - Se abre desde el menú lateral ("Señales en vivo") o al tocar una notificación.
   - Muestra las últimas 100 señales, con la hora de Colombia y el mensaje fijado.
   - Guarda una copia en el celular para abrir rápido y sin internet. */
(function () {
  "use strict";
  if (!window.ITMA_MOBILE_APP) return;

  const $ = id => document.getElementById(id);
  const ZONA = "America/Bogota";
  const RAPIDO = 15000;  // con el chat abierto
  const LENTO = 60000;   // con el chat cerrado (para el contador del menú)

  let sesion = "";
  let abierto = false;
  let timer = null;
  let cargando = false;
  let cache = { ultimo: 0, senales: [], fijado: null };
  let visto = 0;      // id de la última señal que el alumno ya vio
  let pendientes = 0; // llegaron mientras miraba más arriba
  let puedeEscribir = false; // solo los administradores de la web

  const leer = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  // ---------- Formato ----------
  const fHora = new Intl.DateTimeFormat("es-CO", { timeZone: ZONA, hour: "numeric", minute: "2-digit", hour12: true });
  const fDia = new Intl.DateTimeFormat("es-CO", { timeZone: ZONA, weekday: "long", day: "numeric", month: "long" });
  const fClave = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" });

  function etiquetaDia(ms) {
    const clave = fClave.format(ms);
    if (clave === fClave.format(Date.now())) return "Hoy";
    if (clave === fClave.format(Date.now() - 86400000)) return "Ayer";
    const t = fDia.format(ms);
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  function fuerzaPct(f) {
    const m = String(f || "").match(/([\d.]+)\s*\/\s*([\d.]+)/);
    if (!m || !Number(m[2])) return null;
    return Math.max(0, Math.min(100, (Number(m[1]) / Number(m[2])) * 100));
  }

  function el(tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined && txt !== null) e.textContent = txt;
    return e;
  }

  function fila(dl, etiqueta, valor, cls) {
    if (!valor) return;
    dl.appendChild(el("dt", "", etiqueta));
    const dd = el("dd", cls || "", valor);
    dl.appendChild(dd);
    return dd;
  }

  async function api(body) {
    const r = await fetch(window.ITMA_API, { method: "POST", body: JSON.stringify(Object.assign({ token: sesion }, body)) });
    return r.json();
  }

  async function borrar(s, nodo) {
    if (!confirm("¿Borrar este mensaje del chat para todos?")) return;
    try {
      const r = await api({ action: "senalBorrar", id: s.id });
      if (r.error) { alert(r.error); return; }
      cache.senales = cache.senales.filter(x => x.id !== s.id);
      guardar("itma_senales_cache", cache);
      nodo.remove();
    } catch (e) { alert("No se pudo borrar. Revisa tu conexión."); }
  }

  function burbuja(s) {
    const esAdmin = s.tipo === "admin";
    const msg = el("div", "sn-msg" + (esAdmin ? " sn-de-admin" : ""));
    msg.dataset.id = s.id;
    const mini = el("div", "sn-mini" + (esAdmin ? " sn-mini-admin" : ""));
    if (esAdmin) mini.textContent = ((s.autor || "A").trim().charAt(0) || "A").toUpperCase();
    msg.appendChild(mini);
    const b = el("div", "sn-b");
    const who = el("div", "sn-who");
    who.appendChild(el("b", "", esAdmin ? (s.autor || "Administrador") : "ITMA_Bot"));
    const der = el("span", "sn-who-der");
    der.appendChild(el("em", "", "admin"));
    if (puedeEscribir) {
      const x = el("button", "sn-borrar", "🗑");
      x.type = "button";
      x.title = "Borrar mensaje";
      x.setAttribute("aria-label", "Borrar mensaje");
      x.onclick = () => borrar(s, msg);
      der.appendChild(x);
    }
    who.appendChild(der);
    b.appendChild(who);

    if (s.simbolo) {
      const sym = el("div", "sn-sym");
      sym.appendChild(el("h3", "", "⚡ " + s.simbolo));
      if (s.accion) {
        const venta = /VENTA|SELL/.test(s.accion);
        const compra = /COMPRA|BUY/.test(s.accion);
        sym.appendChild(el("span", "sn-pill " + (venta ? "sn-sell" : compra ? "sn-buy" : "sn-otra"), s.accion));
      }
      b.appendChild(sym);
      const dl = el("dl", "sn-grid");
      fila(dl, "Precio entrada", s.entrada);
      fila(dl, "Stop Loss", s.sl, "sn-sl");
      fila(dl, "Take Profit", s.tp, "sn-tp");
      const dd = fila(dl, "Fuerza señal", s.fuerza, "sn-f");
      const pct = fuerzaPct(s.fuerza);
      if (dd && pct !== null) {
        const bar = el("span", "sn-bar");
        const i = el("i");
        i.style.width = pct + "%";
        bar.appendChild(i);
        dd.appendChild(bar);
      }
      b.appendChild(dl);
    }
    if (s.texto) b.appendChild(el("p", "sn-texto", s.texto));

    const pie = el("div", "sn-hr");
    pie.appendChild(el("span", "", s.mercado || ""));
    pie.appendChild(el("span", "", fHora.format(s.hora)));
    b.appendChild(pie);
    msg.appendChild(b);
    return msg;
  }

  // ---------- Pintar ----------
  function pintarFijado() {
    const f = cache.fijado;
    const caja = $("snFijado");
    caja.hidden = !(f && f.texto);
    if (f && f.texto) $("snFijadoTexto").textContent = f.texto;
  }

  function cercaDelFinal() {
    const feed = $("snFeed");
    return feed.scrollHeight - feed.scrollTop - feed.clientHeight < 120;
  }

  function alFinal() {
    const feed = $("snFeed");
    feed.scrollTop = feed.scrollHeight;
    pendientes = 0;
    $("snNuevas").hidden = true;
  }

  function pintarTodo() {
    pintarFijado();
    const feed = $("snFeed");
    feed.replaceChildren();
    if (!cache.senales.length) {
      const v = el("div", "sn-vacio");
      v.appendChild(el("strong", "", "📈 Aquí aparecerán las señales del bot"));
      v.appendChild(el("span", "", "Cada vez que salga una señal la verás aquí y te llegará una notificación."));
      feed.appendChild(v);
      return;
    }
    let dia = "";
    cache.senales.forEach(s => {
      const d = etiquetaDia(s.hora);
      if (d !== dia) { dia = d; feed.appendChild(el("div", "sn-day", d)); }
      feed.appendChild(burbuja(s));
    });
    alFinal();
  }

  function agregar(nuevas) {
    const feed = $("snFeed");
    const abajo = cercaDelFinal();
    if (feed.querySelector(".sn-vacio")) feed.replaceChildren();
    const dias = feed.querySelectorAll(".sn-day");
    let dia = dias.length ? dias[dias.length - 1].textContent : "";
    nuevas.forEach(s => {
      const d = etiquetaDia(s.hora);
      if (d !== dia) { dia = d; feed.appendChild(el("div", "sn-day", d)); }
      feed.appendChild(burbuja(s));
    });
    // quita del principio lo que pase de 100
    const msgs = feed.querySelectorAll(".sn-msg");
    for (let i = 0; i < msgs.length - 100; i++) msgs[i].remove();
    if (abajo) alFinal();
    else {
      pendientes += nuevas.length;
      $("snNuevas").textContent = "↓ " + pendientes + (pendientes === 1 ? " nueva" : " nuevas");
      $("snNuevas").hidden = false;
    }
  }

  function pintarContador() {
    const n = cache.senales.filter(s => s.id > visto).length;
    const b = $("menuSenalesNum");
    if (b) { b.hidden = abierto || n === 0; b.textContent = n > 99 ? "99+" : String(n); }
    const m = $("menuSenales");
    if (m) m.hidden = !sesion;
  }

  function marcarVisto() {
    visto = cache.ultimo;
    guardar("itma_senales_visto", visto);
    pintarContador();
  }

  // ---------- Servidor ----------
  async function actualizar() {
    if (!sesion || cargando || !window.ITMA_API) return;
    cargando = true;
    try {
      const desde = cache.ultimo;
      const r = await fetch(window.ITMA_API, { method: "POST", body: JSON.stringify({ action: "senales", token: sesion, desde }) }).then(x => x.json());
      if (!r || r.error) return;
      $("snEstado").hidden = true;
      cache.fijado = r.fijado || null;
      if (r.puedeEscribir !== undefined && !!r.puedeEscribir !== puedeEscribir) {
        puedeEscribir = !!r.puedeEscribir;
        pintarCaja();
        if (abierto) pintarTodo(); // para mostrar u ocultar los botones de borrar
      }
      // quita los mensajes que un administrador borró
      if (Array.isArray(r.ids)) {
        const vivos = new Set(r.ids);
        const antes = cache.senales.length;
        cache.senales = cache.senales.filter(x => x.id > desde || vivos.has(x.id));
        if (cache.senales.length !== antes && abierto) {
          document.querySelectorAll("#snFeed .sn-msg").forEach(n => { if (!vivos.has(Number(n.dataset.id))) n.remove(); });
        }
      }
      if (r.ultimo < desde) {
        // el historial se reinició en el servidor: se vuelve a cargar completo
        cache = { ultimo: 0, senales: [], fijado: cache.fijado };
        cargando = false;
        return actualizar();
      }
      const nuevas = (r.senales || []).filter(s => s.id > desde);
      cache.senales = cache.senales.concat(nuevas).slice(-100);
      cache.ultimo = Math.max(r.ultimo || 0, cache.ultimo);
      guardar("itma_senales_cache", cache);
      if (abierto) {
        pintarFijado();
        if (desde === 0) pintarTodo(); else if (nuevas.length) agregar(nuevas);
        marcarVisto();
      }
      pintarContador();
    } catch (e) {
      if (abierto) $("snEstado").hidden = false;
    } finally {
      cargando = false;
    }
  }

  // ---------- Caja para escribir (solo administradores) ----------
  function pintarCaja() {
    $("snEscribir").hidden = !puedeEscribir;
    $("snSoloLectura").hidden = puedeEscribir;
  }

  async function enviarMensaje() {
    const caja = $("snTexto");
    const texto = caja.value.trim();
    if (!texto) return;
    const boton = $("snEnviar");
    boton.disabled = true;
    $("snAviso").textContent = "Enviando…";
    try {
      const r = await api({ action: "chatEnviar", texto });
      if (r.error) { $("snAviso").textContent = r.error; return; }
      caja.value = "";
      caja.style.height = "";
      const p = r.push;
      $("snAviso").textContent = !p ? "" : p.error ? "Enviado. Sin notificación: " + p.error
        : "Enviado y notificado a " + p.enviados + (p.enviados === 1 ? " celular." : " celulares.");
      setTimeout(() => { $("snAviso").textContent = ""; }, 5000);
      await actualizar();
      alFinal();
    } catch (e) {
      $("snAviso").textContent = "No se pudo enviar. Revisa tu conexión.";
    } finally {
      boton.disabled = false;
    }
  }

  function programar() {
    clearTimeout(timer);
    if (!sesion) return;
    timer = setTimeout(() => {
      if (!document.hidden) actualizar();
      programar();
    }, abierto ? RAPIDO : LENTO);
  }

  // ---------- Abrir y cerrar ----------
  function abrir() {
    if (!sesion) return;
    if (!abierto) {
      abierto = true;
      $("senalesPantalla").hidden = false;
      document.body.classList.add("sn-abierto");
      if (location.hash !== "#senales") history.pushState({ senales: true }, "", "#senales");
      pintarTodo();
      marcarVisto();
    }
    actualizar();
    programar();
  }

  function cerrar(desdeHistorial) {
    if (!abierto) return;
    abierto = false;
    $("senalesPantalla").hidden = true;
    document.body.classList.remove("sn-abierto");
    if (!desdeHistorial && location.hash === "#senales") history.back();
    pintarContador();
    programar();
  }

  // ---------- Conexión con la app ----------
  document.addEventListener("itma:usuario", e => {
    const u = e.detail || {};
    if (u.conectado) {
      const nueva = (function () { try { return localStorage.getItem("itma_token") || ""; } catch (x) { return ""; } })();
      const primera = !sesion;
      sesion = nueva;
      if (primera) {
        cache = leer("itma_senales_cache", cache) || cache;
        visto = Number(leer("itma_senales_visto", 0)) || 0;
        pintarContador();
        actualizar();
        programar();
        if (location.hash === "#senales") abrir();
      }
    } else {
      sesion = "";
      puedeEscribir = false;
      pintarCaja();
      cerrar(true);
      clearTimeout(timer);
      // los datos del canal son del alumno que estaba conectado
      cache = { ultimo: 0, senales: [], fijado: null };
      visto = 0;
      try { localStorage.removeItem("itma_senales_cache"); localStorage.removeItem("itma_senales_visto"); } catch (x) {}
      pintarContador();
    }
  });

  document.addEventListener("itma:abrir-senales", abrir);
  document.addEventListener("itma:senal-recibida", () => { actualizar(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) actualizar(); });
  window.addEventListener("popstate", () => { if (abierto && location.hash !== "#senales") cerrar(true); });
  window.addEventListener("hashchange", () => { if (location.hash === "#senales") abrir(); });

  document.addEventListener("DOMContentLoaded", () => {
    $("menuSenales").addEventListener("click", () => {
      const fondo = $("menuFondo");
      if (fondo) fondo.click(); // cierra el menú lateral
      abrir();
    });
    $("snVolver").addEventListener("click", () => cerrar(false));
    $("snNuevas").addEventListener("click", alFinal);
    $("snFeed").addEventListener("scroll", () => { if (cercaDelFinal()) { pendientes = 0; $("snNuevas").hidden = true; } });
    $("snFijado").addEventListener("click", () => $("snFijado").classList.toggle("abierto"));
    $("snEnviar").addEventListener("click", enviarMensaje);
    $("snTexto").addEventListener("input", () => {
      const t = $("snTexto");
      t.style.height = "";
      t.style.height = Math.min(t.scrollHeight, 120) + "px"; // crece hasta 5 líneas
    });
    pintarCaja();
    pintarContador();
  });
})();
