import { loadProviderScreens } from '../../../../src/provider/load';
import { lazyScreen } from '../../../../src/platform/lazy-screen';

const Screen = lazyScreen(loadProviderScreens, (zone) => zone.ProviderProfileScreen);

/** U1 · Perfil del proveedor: la cuenta y la configuración agrupada (reemplaza a «Más» en la barra inferior). */
export default function Route() { return <Screen />; }
