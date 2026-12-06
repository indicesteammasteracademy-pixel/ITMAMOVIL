/* Menú lateral de la app móvil.
   app.js avisa quién está conectado con el evento "itma:usuario". */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);

  const abrir = $("menuAbrir");
  const cerrar = $("menuCerrar");
  const fondo = $("menuFondo");
  const lateral = $("menuLateral");
  let conectado = false;

  function abrirMenu() {
    if (!conectado) return;
    lateral.classList.add("abierto");
    fondo.classList.add("visible");
    lateral.setAttribute("aria-hidden", "false");
    abrir.setAttribute("aria-expanded", "true");
    document.body.classList.add("menu-activo");
  }

  function cerrarMenu() {
    lateral.classList.remove("abierto");
    fondo.classList.remove("visible");
    lateral.setAttribute("aria-hidden", "true");
    abrir.setAttribute("aria-expanded", "false");
    document.body.classList.remove("menu-activo");
  }

  function pintarAvatar(foto) {
    const avatar = $("menuAvatar");
    avatar.replaceChildren();
    if (foto) {
      const img = document.createElement("img");
      img.src = foto;
      img.alt = "Foto de perfil";
      avatar.appendChild(img);
    } else {
      avatar.textContent = "👤";
    }
  }

  document.addEventListener("itma:usuario", function (e) {
    const u = e.detail || {};
    conectado = !!u.conectado;
    abrir.classList.toggle("menu-visible", conectado);
    $("menuNombre").textContent = u.nombre || "Estudiante";
    $("menuCorreo").textContent = u.email || "Cuenta de estudiante";
    pintarAvatar(u.foto);
    if (!conectado) cerrarMenu();
  });

  abrir.addEventListener("click", abrirMenu);
  cerrar.addEventListener("click", cerrarMenu);
  fondo.addEventListener("click", cerrarMenu);

  $("menuEditar").addEventListener("click", function () {
    cerrarMenu();
    $("quien").click();
  });

  $("menuSalir").addEventListener("click", function () {
    cerrarMenu();
    $("salir").click();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") cerrarMenu();
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./service-worker.js").catch(console.error);
    });
  }
})();
