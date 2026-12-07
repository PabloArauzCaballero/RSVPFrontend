import { loadHostScreens } from '../../src/host/load';
import { lazyScreen } from '../../src/platform/lazy-screen';
import { useHostRoute } from '../../src/platform/route';

const CelebrationsScreen = lazyScreen(loadHostScreens, (zone) => zone.CelebrationsScreen);

/** C2 · Mis celebraciones: la tabla de eventos. Siempre muestra la lista (también con una sola celebración); `?lista=1` solo se conserva por los enlaces que ya existen. */
export default function CelebrationsRoute() {
  const { onNavigate } = useHostRoute({ activeFallback: false });
  return <CelebrationsScreen onNavigate={onNavigate} />;
}
