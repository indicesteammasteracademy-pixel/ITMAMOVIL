/* Configuración de Firebase (proyecto itma-academy).
   Estos datos son públicos por diseño: van dentro de la app y NO permiten enviar
   notificaciones. Se sacan de la consola de Firebase:
   - config:   ⚙️ Configuración del proyecto → General → Tus apps → app web "ITMA PWA"
   - vapidKey: ⚙️ Configuración del proyecto → Cloud Messaging → Certificados de push web
   Configurado el 6 de diciembre de 2026. */
self.ITMA_FIREBASE = {
  config: {
    apiKey: "AIzaSyBXOS2xBriicTmjE6slT-psn_z6UJu8LKo",
    authDomain: "itma-academy.firebaseapp.com",
    projectId: "itma-academy",
    storageBucket: "itma-academy.firebasestorage.app",
    messagingSenderId: "680905641538",
    appId: "1:680905641538:web:efe2e090706ff002e867db"
  },
  vapidKey: "BES90VqOUToyoz7_c6uJl-akCU7irukwwEvcl6MYcK2l05OiBMlvnxQxNPXsO8yzt6tyL2bque-asKQ9jsjsJzo"
};
