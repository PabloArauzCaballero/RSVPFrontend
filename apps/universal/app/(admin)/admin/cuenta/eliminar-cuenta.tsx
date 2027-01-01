import { loadAdminScreens } from '../../../../src/admin/load';
import { lazyScreen } from '../../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../../src/platform/route';

const Screen = lazyScreen(loadAdminScreens, (zone) => zone.AdminAccountDeleteScreen);

/** U1 · Eliminar la cuenta (DELETE /users/me, D-5; 409 si es el último administrador). */
export default function Route() { const { onNavigate } = useHostRoute(); return <Screen onNavigate={onNavigate} />; }
