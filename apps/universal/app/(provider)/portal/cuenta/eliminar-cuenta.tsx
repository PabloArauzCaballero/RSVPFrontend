import { loadProviderScreens } from '../../../../src/provider/load';
import { lazyScreen } from '../../../../src/platform/lazy-screen';

const Screen = lazyScreen(loadProviderScreens, (zone) => zone.ProviderAccountDeleteScreen);

/** U1 · Eliminar la cuenta (DELETE /users/me, D-5). */
export default function Route() { return <Screen />; }
