
(function () {
  "use strict";

  if (!window.ITMA_MOBILE_APP) return;

  document.addEventListener("DOMContentLoaded", async function () {
    const cap = window.Capacitor;

    if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) {
      console.log("ITMA: esperando entorno nativo.");
      return;
    }

    if (typeof cap.registerPlugin !== "function") {
      console.error("ITMA: no se encontró el registro de plugins.");
      return;
    }

    const FirebaseMessaging = cap.registerPlugin("FirebaseMessaging");

    if (!cap.isPluginAvailable("FirebaseMessaging")) {
      console.error("ITMA: Firebase Messaging no está disponible.");
      return;
    }

    function guardarToken(token) {
      if (!token) return;

      const anterior = localStorage.getItem("itma_fcm_token");

      localStorage.setItem("itma_fcm_token", token);
      console.log("ITMA TOKEN FCM:", token);

      // Mostrar el token solamente cuando sea nuevo.
      // Es una ayuda temporal para la primera prueba.
      if (token !== anterior) {
        window.prompt("Copia tu token FCM y guárdalo para entregarlo al CEO:", token);
      }
    }

    try {
      await FirebaseMessaging.addListener("tokenReceived", function (event) {
        guardarToken(event.token);
      });

      await FirebaseMessaging.addListener("notificationReceived", function (event) {
        console.log("ITMA: notificación recibida:", event.notification);
      });

      await FirebaseMessaging.addListener("notificationActionPerformed", function (event) {
        console.log("ITMA: el usuario abrió una notificación:", event.notification);
      });

      let permiso = await FirebaseMessaging.checkPermissions();

      if (permiso.receive !== "granted") {
        permiso = await FirebaseMessaging.requestPermissions();
      }

      if (permiso.receive !== "granted") {
        console.warn("ITMA: permiso de notificaciones no concedido.");
        return;
      }

      const resultado = await FirebaseMessaging.getToken();

      guardarToken(resultado.token);

      console.log("ITMA: Firebase Messaging está activo.");

    } catch (error) {
      console.error("ITMA: error al iniciar Firebase:", error);
    }
  });
})();
