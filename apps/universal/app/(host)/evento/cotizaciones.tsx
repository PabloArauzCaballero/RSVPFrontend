import { loadHostScreens } from '../../../src/host/load';
import { lazyScreen } from '../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../src/platform/route';

const MyQuotesScreen = lazyScreen(loadHostScreens, (zone) => zone.MyQuotesScreen);

/** P2 · Mis cotizaciones: lo que el anfitrión pidió a proveedores, con su estado. */
export default function MyQuotesRoute() { const { celebrationId, onNavigate } = useHostRoute(); return <MyQuotesScreen celebrationId={celebrationId} onNavigate={onNavigate} />; }
