import { loadHostScreens } from '../../../src/host/load';
import { lazyScreen } from '../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../src/platform/route';

const HostMessagesScreen = lazyScreen(loadHostScreens, (zone) => zone.HostMessagesScreen);

/** W6-3 · «Mis mensajes»: las plantillas de WhatsApp del anfitrión (por cuenta) y la biblioteca de DOne. */
export default function HostMessagesRoute() { const { celebrationId, onNavigate } = useHostRoute(); return <HostMessagesScreen celebrationId={celebrationId} onNavigate={onNavigate} />; }
