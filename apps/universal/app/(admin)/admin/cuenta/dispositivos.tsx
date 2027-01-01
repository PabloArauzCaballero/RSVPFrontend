import { loadAdminScreens } from '../../../../src/admin/load';
import { lazyScreen } from '../../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../../src/platform/route';

const Screen = lazyScreen(loadAdminScreens, (zone) => zone.AdminAccountDevicesScreen);

/** U1 · Dispositivos de confianza (GET/DELETE /auth/devices). */
export default function Route() { const { onNavigate } = useHostRoute(); return <Screen onNavigate={onNavigate} />; }
