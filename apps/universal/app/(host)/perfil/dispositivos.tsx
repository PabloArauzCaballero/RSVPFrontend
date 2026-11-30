import { loadHostScreens } from '../../../src/host/load';
import { lazyScreen } from '../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../src/platform/route';

const ProfileDevicesScreen = lazyScreen(loadHostScreens, (zone) => zone.ProfileDevicesScreen);

/** M3 · Dispositivos de confianza (GET/DELETE /auth/devices). */
export default function ProfileDevicesScreenRoute() { const { celebrationId, onNavigate } = useHostRoute(); return <ProfileDevicesScreen celebrationId={celebrationId} onNavigate={onNavigate} />; }
