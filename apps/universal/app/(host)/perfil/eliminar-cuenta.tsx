import { loadHostScreens } from '../../../src/host/load';
import { lazyScreen } from '../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../src/platform/route';

const ProfileDeleteScreen = lazyScreen(loadHostScreens, (zone) => zone.ProfileDeleteScreen);

/** M3 · Eliminar la cuenta (DELETE /users/me, D-5). */
export default function ProfileDeleteScreenRoute() { const { celebrationId, onNavigate } = useHostRoute(); return <ProfileDeleteScreen celebrationId={celebrationId} onNavigate={onNavigate} />; }
