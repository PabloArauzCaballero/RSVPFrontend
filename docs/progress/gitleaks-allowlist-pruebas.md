# gitleaks: excepciones de valores de prueba (L35)

Fecha: 2026-12-05. Rama `chore/gitleaks-allowlist-pruebas` desde la oficial `812d9c0a`. Catálogo: **L35**
(rama `bugs/catalogo` de RSVPBackend).

## Qué se encontró

gitleaks 8.24.3 (binario oficial `gitleaks_8.24.3_linux_x64.tar.gz`, sha256 `9991e0b2…f4ee29c`, igual a
`gitleaks_8.24.3_checksums.txt`) sobre el árbol de la oficial (`a022252e` y `812d9c0a`, mismo resultado)
marca 9 avisos `generic-api-key`. Los 9 son falsos positivos:

| Archivo y línea | Valor | Qué es |
|---|---|---|
| `packages/testing/src/contract-mock.ts:30` | `Zk3p9…DdEe` | token de invitación inventado del simulador de contratos |
| `packages/testing/src/contract-mock.ts:31` | `Cn4o8…TtuU` | ídem (invitado confirmado) |
| `apps/seo-web/scripts/e2e-rsvp.mjs:187` | `Fr3sh9…DdE` | token de invitado que el recorrido agrega al simulador |
| `apps/universal/scripts/e2e-guests.mjs:221` | `Ap9pT0k3n…BbCc` | ídem |
| `apps/seo-web/tests/gifts-r5.test.tsx:340-341` | `rsvp.gift.purchase.v1` | nombre de una clave de `localStorage` |
| `apps/universal/test/invitation-preview.test.tsx:161` | `tok-1234567890abcdef` | credencial de juguete de una prueba |
| `packages/design-editor/src/test/fidelity.test.ts:211` | `0b9f6f4e-…-3f4d0f1f7a1` | UUID mal formado usado como id hostil |
| `.agents/skills/video/evals/evals.json:104` | `sk_live_123abc` | clave falsa a propósito en una evaluación de la skill vendorizada (la evaluación pide rechazarla) |

Ninguno da acceso a un servicio: los tokens solo los acepta el simulador de `packages/testing` y tienen la
forma armada a mano (`…-_AaBbCc…`).

## Qué cambia

`.gitleaks.toml` en la raíz: reglas por defecto + una excepción por archivo dentro de `generic-api-key`, con
`condition = "AND"` (ruta exacta **y** valor exacto). En 8.24.3 las `[[allowlists]]` globales con
`targetRules` no tienen efecto (probado: siguen 9 avisos); dentro de la regla sí.

## Evidencia (Linux, 2026-12-05)

```
gitleaks dir . (sin .gitleaks.toml, control)                    → leaks found: 9   (exit 1)
gitleaks dir . (con .gitleaks.toml)                             → no leaks found   (exit 0)
gitleaks git . (historia completa, sin .gitleaks.toml)          → leaks found: 7
gitleaks git . (historia completa, con .gitleaks.toml)          → no leaks found
negativo: token nuevo con la misma forma en contract-mock.ts    → leaks found: 1 (contract-mock.ts:511)
negativo: el mismo valor permitido en otro archivo              → leaks found: 1 (apps/universal/test/zz-tmp.ts:1)
```

Corrección del 2026-12-05 (VEREDICTO 641012f, revisora R5): la excepción de los recorridos e2e juntaba 2 rutas
y 2 valores, y con `AND` permitía cada valor en cualquiera de los dos archivos. Ahora es una excepción por
archivo con su único valor. Medido en macOS con el binario oficial 8.24.3 (darwin_arm64), desde la raíz:

```
config anterior + Fr3sh9…DdE copiado a e2e-guests.mjs           → no leaks found   (el fallo)
config nueva    + Fr3sh9…DdE copiado a e2e-guests.mjs           → leaks found: 1
config nueva, árbol limpio                                      → no leaks found
```

Los dos negativos se deshicieron después de medirlos (`git status` limpio salvo los archivos de este PR).

La corrida en macOS de Claude en el Mac (8.24.3 darwin_arm64) está arriba y en el comentario «## gitleaks» del PR. Lint, typecheck,
unitarias y `test:visual` no aplican: no cambia código ni pantallas.

## Reversión

`git revert` del commit: vuelven los 9 avisos, sin otro efecto.
