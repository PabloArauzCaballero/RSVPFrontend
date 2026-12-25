# Rendimiento en el teléfono: JSX sin NativeWind y sesión en memoria (2026-12-25)

Rama `perf/nativo-sin-nativewind` sobre `chore/deploy-contabo-coolify` (`e2663330`, el commit del build 42). Reporte del dueño del 2026-12-24: la app sigue lenta en el celular y la web no.

## Causa raíz (solo nativa)

1. `jsxImportSource: "nativewind"` envolvía **cada** `View`, `Text` y `Pressable` en un componente de `react-native-css-interop` (contextos, estado, efecto y un segundo render cuando el estilo es un objeto nuevo). Ninguna pantalla usa `className`: las de la app se dibujan con tokens. En web ese envoltorio casi no hace nada.
2. `createNativeSessionStore` leía y parseaba el llavero en **cada** pedido. La web usa memoria.

## Qué cambia

- `apps/universal/babel.config.js`: solo `babel-preset-expo` (sigue aplicando el plugin de worklets de Reanimated). Tailwind web (`metro.config.js`, `global.css`) no cambia.
- `packages/auth/src/session/stores.ts`: una lectura del llavero y luego memoria. La memoria cambia solo tras una escritura correcta, una lectura fallida no se recuerda y cerrar sesión la vacía primero.
- `packages/ui/src/index.tsx`: el catálogo de desarrollo pasa de clases a tokens; `Button` y `Card` pierden `className` (sin usos).
- Pruebas `native-jsx-runtime.test.ts` (impide que el envoltorio vuelva) y 4 nuevas en `packages/auth/test/session.test.ts`.
- Aparte: 4 pruebas que vencieron el 19-dic-2026 (la fecha del evento de prueba) fijan el reloj. Fallaban igual en la base.

## Medición (RUNS)

Banco en Node sin JIT con `react-native-css-interop` 0.2.7 real y `react-native` simulado, 50 filas de invitados. **No es un iPhone**: mide solo el costo del envoltorio.

| | Con NativeWind | Sin |
|---|---|---|
| Montar | 25,7 ms | 11,3 ms |
| Actualizar | 12,4 ms | 2,5 ms |

## Verificación (2026-12-25, todas con salida 0)

- `yarn lint:code`, `yarn harness:validate`, gitleaks 8.30.1 (0 hallazgos).
- `tsc --noEmit` de `@rsvp/universal` y typecheck de los otros 18 paquetes. Con `.expo/types` generado por `expo start` falla `src/push/lifecycle.tsx:75`: es CA-2 del catálogo, anterior a este cambio.
- `@rsvp/auth` 137 pasan y 3 se omiten (necesitan Identity real); `@rsvp/ui` 661; `@rsvp/universal` 1173 + 1003 pasan y 1 se omite.
- `expo export --platform ios`: `CssInterop` aparece 0 veces en el paquete.
- `playwright.celebracion.config.ts` en Chrome real contra el mock de contratos, 390×844 claro y oscuro: 4 de 4.

## NOT VERIFIED

- Tiempos y aspecto en un iPhone o Android real.
- Recorrido contra el backend real: TEST está apagado.
- 768 y 1280 px, en-US y la comparación visual completa.

## Reversión

Revertir el commit y compilar otra versión. No cambia datos, contratos ni el formato guardado en el llavero.
