import { loadHostScreens } from '../../../src/host/load';
import { lazyScreen } from '../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../src/platform/route';

const ProfileDetailsScreen = lazyScreen(loadHostScreens, (zone) => zone.ProfileDetailsScreen);

/** M3 · Datos personales (PATCH /users/me). */
export default function ProfileDetailsScreenRoute() { const { celebrationId, onNavigate } = useHostRoute(); return <ProfileDetailsScreen celebrationId={celebrationId} onNavigate={onNavigate} />; }
