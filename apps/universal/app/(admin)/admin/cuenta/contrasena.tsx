import { loadAdminScreens } from '../../../../src/admin/load';
import { lazyScreen } from '../../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../../src/platform/route';

const Screen = lazyScreen(loadAdminScreens, (zone) => zone.AdminAccountPasswordScreen);

/** U1 · Cambio de contraseña con la sesión abierta (POST /auth/password). */
export default function Route() { const { onNavigate } = useHostRoute(); return <Screen onNavigate={onNavigate} />; }
