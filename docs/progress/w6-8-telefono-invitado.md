# W6-8 FE · El anfitrión agrega o cambia el teléfono de un invitado

Rama `feat/w6-8-telefono-invitado`, desde `origin/chore/deploy-contabo-coolify` `01ba192e` (#309). Decisión de Pablo del 2026-12-06 (ya tomada). El backend está en la oficial: BE #254, merge `9f40568c`, guest-rsvp **1.17.0**, AsyncAPI 1.36.0 (AsyncAPI no afecta al FE).

Fecha de la evidencia: 2026-12-06 (UTC). Linux en la nube, Node v22.23.5 (`.nvmrc` pide 24.18.1). **Sin Docker.**

## Resultado observable

- Detalle de un invitado **sin** teléfono: el texto dice el motivo y pide agregarlo (`hostMessages.detail.noPhone`), y aparece «Agregar número».
- Detalle **con** teléfono: junto a «Invitar/Recordar por WhatsApp», «Cambiar número».
- Los dos botones abren el campo de teléfono de la app (`PhoneField`: país y número, se guarda en E.164, con Bolivia elegida por defecto), con el foco en el número. Se valida al salir del campo y al guardar (V2): vacío → «Escribe el número de WhatsApp de {nombre}»; dígitos de más o de menos → «Revisa el número…». El error queda asociado al campo (`aria-invalid` + `aria-describedby`).
- «Guardar número» → `PUT /guests/celebrations/{id}/guests/{guestId}/phone` `{ "phone": "+591…" }`, **una sola vez** aunque se toque dos veces (puerta single-flight, botón ocupado, campo bloqueado). La respuesta (`Guest`) se escribe en la caché del detalle (el número normalizado se ve al instante) y se vuelve a leer la lista, que es una proyección: el «Abierto en WhatsApp» del número anterior desaparece.
- El resultado se anuncia en una región `role="status"` («Guardamos el número de {nombre}…» / «Cambiamos el número…») y el foco vuelve al botón que abrió el campo (ya como «Cambiar número»). «Cancelar» cierra sin enviar y devuelve el foco.
- Al **cambiar**, una nota dice qué pasa con el chat anterior y que el enlace personal ya entregado sigue funcionando (BE #254).
- Rechazos del servidor: 422 `field: "phone"` y 422 `CONTACT_REQUIRED` se muestran en el campo y el foco vuelve a él; 403 («solo quienes administran…») y 404 («ya no encontramos a {nombre}», y el hook vuelve a leer la lista y el detalle) se muestran arriba como alerta; red, 5xx y 401 pasan por el aviso compartido (`FailureNotice`). En todos los casos lo escrito se conserva.
- Colaboradores de solo lectura (`contactsHidden`): no ven ningún botón. El servidor responde 403 de todos modos (PF-3).

**Conflicto/versión:** la ruta no usa `If-Match` ni versión. El mismo número dos veces no cambia nada en el servidor (PUT idempotente), así que no hay conflicto que resolver, solo el doble envío que se evita en el cliente.

**Fuera de alcance:** quitar el número (`{ "phone": null }`) no se ofrece en la interfaz. El pedido es agregar o cambiar. El simulador y el hook ya lo soportan.

## REQ → cambio → prueba → resultado

| REQ | Cambio | Prueba | Nivel |
|---|---|---|---|
| Contrato 1.17.0 | `packages/contracts` (`generate --ref 9f40568c`: guest-rsvp 1.17.0 y, por estar en la misma oficial, provider-catalog 3.20.0, idéntico al de FE #310) | `check:generated` exit 0, `check:source` exit 0; prueba «the route the screen calls is the published one» | **TESTED** |
| Agregar número | `guest-detail-screen.tsx` (`WhatsappSection`), `guest-phone-editor.tsx`, `query-hooks` `changePhone`/`useChangeGuestPhone`, `forms` `guestPhoneSchema` | `apps/universal/test/w6-8-guest-phone.test.tsx` (flujo completo, axe sin violaciones, doble toque = 1 PUT, foco, anuncio), `hook-routes.test.tsx`, `rsvp.test.ts` | **TESTED** (web, simulador) |
| Cambiar número | ídem | «with a number: Cambiar número…» (número precargado, nota, `whatsappStatus` desaparece) | **TESTED** (web, simulador) |
| Validación y errores | `guest-phone-editor.tsx` (`phoneRefusal`) | validación local, 422/422 CONTACT_REQUIRED/403/404, red, función pura | **TESTED** |
| Sin permiso | `contactsHidden` → sin botón | «READ collaborators…» | **TESTED** |
| Textos | `hostMessages.detail.noPhone` y `hostMessages.phone.*` en es-BO, en-US y pt-BR | la prueba de i18n de W6 (mismas claves en los tres; pt-BR no es copia) y el flujo en es-BO y en-US | **TESTED** |
| Simulador | `contract-mock.ts` `changePhone` (E.164, 422, CONTACT_REQUIRED, idempotente, cierra chats anteriores) | «the contract simulator follows guest-rsvp 1.17.0» | **TESTED** |
| Prueba anterior | `w6-whatsapp.test.tsx`: la aserción que exigía que **no** se pidiera agregar el número pasa a exigir «Agregar número» y ningún botón de chat | — | **TESTED** |

**Fallan sin el cambio:** con `guest-detail-screen.tsx` y `contract-mock.ts` devueltos a la base, `w6-8-guest-phone.test.tsx` da `7 failed | 3 passed (10)`. Las 3 que pasan son la lectura del spec vendorizado, el caso negativo de solo lectura (sin botón también en la base) y la función pura del editor.

## Evidencia visual

`docs/progress/evidence/w6-8-telefono-invitado/`: arnés del repo `apps/universal/test/w6-visual` (escenas nuevas `add-phone`, `add-phone-required`, `add-phone-saved`, `change-phone`, más `no-phone`), Chromium 1243 de Linux, deviceScaleFactor 2, `reducedMotion: reduce`, 390×844 claro y oscuro en es-BO y en-US: 20 capturas, `axe-report.json` con **0 críticos o serios, 0 errores de página, 0 elementos fuera de pantalla y 0 pistas leídas dos veces** (regla `label-content-name-mismatch` activada).

```
cd apps/universal && node test/w6-visual/capture.mjs --chromium /opt/pw-browsers/chromium \
  --scenes no-phone,add-phone,add-phone-required,add-phone-saved,change-phone --out ../../docs/progress/evidence/w6-8-telefono-invitado
```

Movimiento (`rsvp-motion-design`): no se agrega animación. El aviso de éxito y el de error usan el `Notice` existente (entrada `Enter`, que respeta el movimiento reducido).

## Sigue sin probar (NOT VERIFIED), pasos para Claude en el Mac

1. Backend con BE #254 (`9f40568c` o posterior) por Kong: `docker compose -f compose.yaml --profile apps up -d --build` en RSVPBackend; esperar `200` en `curl -s -o /dev/null -w '%{http_code}' http://localhost:8000/guests/health`.
2. FE de esta rama contra ese Kong (`EXPO_PUBLIC_API_URL=http://localhost:8000`, `yarn workspace @rsvp/universal web`), en Chrome real: con un anfitrión, un invitado **con correo y sin teléfono** → «Agregar número» → `71234567` → «Guardar número»: el detalle muestra `+59171234567`, la lista también y «Invitar por WhatsApp» abre `wa.me/59171234567`.
3. «Cambiar número» → otro número: el `whatsappStatus` anterior desaparece de la lista; el siguiente «Invitar por WhatsApp» arma el chat al número nuevo.
4. Negativos: un colaborador READ no ve el botón (y `PUT` directo responde 403); borrar el invitado en otra pestaña y guardar → «Ya no encontramos…» y la pantalla pasa a «No encontramos a este invitado».
5. Puerta visual completa en macOS (`host/guests` es compartido por pantallas del anfitrión): `CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" yarn workspace @rsvp/universal test:visual --trace off`. Si cambia `host-invitado-*`, regenerar solo esas pantallas y pegar la imagen.
6. iPhone y Android: VoiceOver/TalkBack anuncian el resultado y el foco vuelve al botón.

También NOT VERIFIED: TEST (Coolify) y CI remota.

## Reversión

Revertir este PR. El backend 1.17.0 sigue aceptando la ruta, pero nadie la llama. No hay datos que revertir en el FE. Los teléfonos ya guardados son el dato vigente del invitado.
