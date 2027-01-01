import { Stack } from 'expo-router';
import { stackScreenOptions } from '../../src/platform/stack-options';
import { errorBoundaryFor } from '../../src/platform/error-boundary';
import { useT } from '../../src/platform/providers';
import { useRouteDocumentTitle } from '../../src/platform/screen-arrival';

/** M11: an error inside (auth) keeps the rest of the app alive and offers a retry of this area. */
export const ErrorBoundary = errorBoundaryFor('auth');

export default function AuthLayout() {
  const t = useT();
  // U12: the tab names the screen (sign-in, register, recovery, verification), not just the app.
  useRouteDocumentTitle({
    login: t('auth.signInTitle'), registro: t('auth.registerTitle'), recuperar: t('auth.recoverTitle'),
    restablecer: t('auth.reset.title'), 'verificar-correo': t('auth.verify.title'), bienvenida: t('welcome.label')
  });
  return <Stack screenOptions={stackScreenOptions} />;
}
