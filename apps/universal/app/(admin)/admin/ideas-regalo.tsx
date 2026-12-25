import { loadAdminScreens } from '../../../src/admin/load';
import { lazyScreen } from '../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../src/platform/route';

const GiftIdeasScreen = lazyScreen(loadAdminScreens, (zone) => zone.GiftIdeasScreen);

/** Carril D · Ideas de regalo y lo que escriben los anfitriones. */
export default function Route() { const { onNavigate } = useHostRoute(); return <GiftIdeasScreen onNavigate={onNavigate} />; }
