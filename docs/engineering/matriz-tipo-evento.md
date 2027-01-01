# Matriz tipo de evento x parte del editor

Implementación: `apps/universal/src/host/event-profile.ts`. Textos: `packages/i18n/locales/{es-BO,en-US}/host.ts`, bloque `eventCopy`. Datos de los tipos: RSVPBackend, `docs/architecture/matriz-tipo-evento.md`.

## Qué partes se muestran

Las partes `Lo básico` y `Quiénes` siempre. Las demás salen de `enabledSections` del tipo (lo que devuelve el backend):

| Parte del editor | Sección del tipo que la habilita |
|---|---|
| Dónde (`lugares`) | venues |
| Historia / Sobre el evento (`historia`) | story |
| Programa (`itinerario`) | schedule |
| Más detalles (`secciones`) | dressCode, faq, recommendations (cada bloque por separado) |

Resultado con los tipos sembrados hoy:

| Tipo | Partes | Bloques de "Más detalles" |
|---|---|---|
| WEDDING | 6 | vestimenta, preguntas, recomendaciones |
| QUINCEANERA | 6 | vestimenta, preguntas |
| BAUTIZO | 6 | preguntas |
| ANNIVERSARY | 6 | preguntas |
| BIRTHDAY | 6 | preguntas |
| CORPORATE | 5 (sin historia) | preguntas, recomendaciones |

Salvaguardas: si el tipo no carga o no lista secciones se muestran todas; una parte que la invitación ya tiene rellena se muestra aunque el tipo no la habilite; un enlace a una parte oculta abre `Lo básico`.

## Textos por familia

Familias: wedding (WEDDING, ENGAGEMENT), anniversary (ANNIVERSARY, GOLDEN_WEDDING, SILVER_WEDDING), quince (QUINCEANERA), birthday (BIRTHDAY, ADULT_BIRTHDAY), baptism (BAUTIZO, FIRST_COMMUNION), corporate (CORPORATE) y generic (cualquier otro código). Cada familia define, en es-BO y en-US: nombre y etiqueta de la parte de historia, su ayuda, la descripción de "Dónde", ejemplo de nombre de la celebración, ayuda de anfitriones, ejemplo de lugar, pista y ejemplo de referencia del lugar, y el título vacío de la galería. Un tipo nuevo sin entrada usa `generic`; para darle texto propio se agrega su código a `FAMILY_OF_CODE` o una familia nueva.

## Pendiente

Los tipos de lugar (Ceremonia, Recepción, Otro) y las recomendaciones (Hospedaje, Transporte) son iguales para todos los tipos. La pantalla de idiomas y el editor de diseño conservan el rótulo "Historia".
