import { loadHostScreens } from '../../../../../src/host/load';
import { lazyScreen } from '../../../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../../../src/platform/route';

const HostQuoteScreen = lazyScreen(loadHostScreens, (zone) => zone.HostQuoteScreen);

/** P2 · Pedir cotización con los datos del evento ya llenos. */
export default function HostQuoteRoute() { const { celebrationId, onNavigate, params } = useHostRoute(); return <HostQuoteScreen celebrationId={celebrationId} onNavigate={onNavigate} slug={params['slug'] ?? ''} />; }
