import { loadHostScreens } from '../../../src/host/load';
import { lazyScreen } from '../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../src/platform/route';

const ProfileScreen = lazyScreen(loadHostScreens, (zone) => zone.ProfileScreen);

/** M3 · Perfil: identidad y configuración agrupada (reemplaza a «Más» en la barra inferior). */
export default function ProfileScreenRoute() { const { celebrationId, onNavigate } = useHostRoute(); return <ProfileScreen celebrationId={celebrationId} onNavigate={onNavigate} />; }
