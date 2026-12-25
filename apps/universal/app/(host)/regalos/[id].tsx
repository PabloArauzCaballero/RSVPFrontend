import { loadHostScreens } from '../../../src/host/load';
import { lazyScreen } from '../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../src/platform/route';

const GiftDetailScreen = lazyScreen(loadHostScreens, (zone) => zone.GiftDetailScreen);

/** D-11 · un regalo de la lista: editarlo, moverlo y quitarlo. */
export default function GiftDetailRoute() { const { celebrationId, onNavigate, params } = useHostRoute(); return <GiftDetailScreen celebrationId={celebrationId} onNavigate={onNavigate} giftId={params['id']} />; }
