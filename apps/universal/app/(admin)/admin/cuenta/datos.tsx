import { loadAdminScreens } from '../../../../src/admin/load';
import { lazyScreen } from '../../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../../src/platform/route';

const Screen = lazyScreen(loadAdminScreens, (zone) => zone.AdminAccountDetailsScreen);

/** U1 · Datos personales (PATCH /users/me). */
export default function Route() { const { onNavigate } = useHostRoute(); return <Screen onNavigate={onNavigate} />; }
