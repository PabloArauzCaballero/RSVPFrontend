import { loadProviderScreens } from '../../../../src/provider/load';
import { lazyScreen } from '../../../../src/platform/lazy-screen';

const Screen = lazyScreen(loadProviderScreens, (zone) => zone.ProviderAccountDevicesScreen);

/** U1 · Dispositivos de confianza (GET/DELETE /auth/devices). */
export default function Route() { return <Screen />; }
