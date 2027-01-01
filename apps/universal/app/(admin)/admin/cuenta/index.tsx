import { loadAdminScreens } from '../../../../src/admin/load';
import { lazyScreen } from '../../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../../src/platform/route';

const Screen = lazyScreen(loadAdminScreens, (zone) => zone.AdminProfileScreen);

/** U1 · Perfil del administrador: la cuenta y la configuración agrupada (reemplaza a «Más» en la barra inferior). */
export default function Route() { const { onNavigate } = useHostRoute(); return <Screen onNavigate={onNavigate} />; }
