import { loadProviderScreens } from '../../../../src/provider/load';
import { lazyScreen } from '../../../../src/platform/lazy-screen';

const Screen = lazyScreen(loadProviderScreens, (zone) => zone.ProviderAccountDetailsScreen);

/** U1 · Datos personales del proveedor (PATCH /users/me). */
export default function Route() { return <Screen />; }
