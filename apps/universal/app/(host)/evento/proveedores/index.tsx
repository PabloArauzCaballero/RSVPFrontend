import { loadHostScreens } from '../../../../src/host/load';
import { lazyScreen } from '../../../../src/platform/lazy-screen';
import { useHostRoute } from '../../../../src/platform/route';

const HostProvidersScreen = lazyScreen(loadHostScreens, (zone) => zone.HostProvidersScreen);

/** P2 · Proveedores para tu evento (filtros por categoría, ciudad y precio). `?categoria=` y `?ciudad=` llegan desde la fila de Inicio. */
export default function HostProvidersRoute() {
  const { celebrationId, onNavigate, params } = useHostRoute();
  return <HostProvidersScreen celebrationId={celebrationId} onNavigate={onNavigate} {...(params['categoria'] ? { category: params['categoria'] } : {})} {...(params['ciudad'] ? { city: params['ciudad'] } : {})} />;
}
