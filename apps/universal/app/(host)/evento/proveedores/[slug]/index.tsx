import { loadHostScreens } from '../../../../../src/host/load';
import { lazyScreen } from '../../../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../../../src/platform/route';

const HostProviderSheetScreen = lazyScreen(loadHostScreens, (zone) => zone.HostProviderSheetScreen);

/** P2 · Ficha del proveedor dentro de la app del anfitrión. */
export default function HostProviderRoute() { const { celebrationId, onNavigate, params } = useHostRoute(); return <HostProviderSheetScreen celebrationId={celebrationId} onNavigate={onNavigate} slug={params['slug'] ?? ''} />; }
