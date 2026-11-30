/** First-launch welcome of the app (M5): one idea per page, español de tú. Voz: docs/design/voz-y-copy.md. */
export const welcomeEsBO = {
  label: "Bienvenida a DOne",
  pageOf: "Página {{current}} de {{total}}",
  skip: "Saltar",
  skipLabel: "Saltar la bienvenida e ir a entrar",
  /** Development demo /arranque only. */
  replay: "Ver el arranque otra vez",
  next: "Siguiente",
  register: "Crear mi cuenta",
  signIn: "Ya tengo cuenta",
  slides: {
    create: { title: "Crea tu invitación en minutos", body: "Elige el tipo de evento, escribe los datos y tu invitación queda lista para compartir." },
    template: { title: "Elige tu plantilla y hazla tuya", body: "Cambia colores, letras y fotos, y mira cómo queda mientras lo haces." },
    guests: { title: "Tus invitados confirman sin crear cuenta", body: "Cada invitado recibe su enlace personal y responde en un toque. Tú ves la lista al día." },
    gifts: { title: "Regalos y proveedores para tu evento", body: "Arma tu lista de regalos y encuentra proveedores de Bolivia para cada detalle." },
    start: { title: "Todo listo para empezar", body: "Crea tu cuenta y arma tu primera invitación. Si ya tienes cuenta, entra y sigue donde lo dejaste." }
  }
} as const;
