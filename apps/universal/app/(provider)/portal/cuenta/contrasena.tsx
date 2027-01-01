import { loadProviderScreens } from '../../../../src/provider/load';
import { lazyScreen } from '../../../../src/platform/lazy-screen';

const Screen = lazyScreen(loadProviderScreens, (zone) => zone.ProviderAccountPasswordScreen);

/** U1 · Cambio de contraseña con la sesión abierta (POST /auth/password). */
export default function Route() { return <Screen />; }
