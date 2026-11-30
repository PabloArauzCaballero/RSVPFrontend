import { useRouter, type Href } from 'expo-router';
import { RedirectIfSignedIn } from '../../src/auth/route-guard';
import { AUTH_ROUTES } from '../../src/auth/routes';
import { WelcomeScreen } from '../../src/welcome/welcome-screen';

/** M5 · the first-launch welcome. It replaces itself on the way out, so Back from sign-in or sign-up never comes back to it. */
export default function WelcomeRoute() {
  const router = useRouter();
  return (
    <RedirectIfSignedIn returnTo={null}>
      <WelcomeScreen onFinish={(to) => router.replace((to === 'register' ? AUTH_ROUTES.register : AUTH_ROUTES.login) as Href)} />
    </RedirectIfSignedIn>
  );
}
