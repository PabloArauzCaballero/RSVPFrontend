import { loadHostScreens } from '../../../src/host/load';
import { lazyScreen } from '../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../src/platform/route';

const ProfilePasswordScreen = lazyScreen(loadHostScreens, (zone) => zone.ProfilePasswordScreen);

/** M3 · Cambio de contraseña con la sesión abierta (POST /auth/password). */
export default function ProfilePasswordScreenRoute() { const { celebrationId, onNavigate } = useHostRoute(); return <ProfilePasswordScreen celebrationId={celebrationId} onNavigate={onNavigate} />; }
