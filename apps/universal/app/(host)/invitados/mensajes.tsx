import { lazyScreen } from '../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../src/platform/route';

/** W6-3 · its own web chunk: «Mis mensajes» loads only when the host opens it. */
const HostMessagesScreen = lazyScreen(() => import('../../../src/host/guests/messages-screen'), (zone) => zone.HostMessagesScreen);

/** W6-3 · «Mis mensajes»: las plantillas de WhatsApp del anfitrión (por cuenta) y la biblioteca de DOne. */
export default function HostMessagesRoute() { const { celebrationId, onNavigate } = useHostRoute(); return <HostMessagesScreen celebrationId={celebrationId} onNavigate={onNavigate} />; }
