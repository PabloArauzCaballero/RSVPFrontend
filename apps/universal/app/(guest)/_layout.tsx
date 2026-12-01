import { Stack } from 'expo-router';
import { stackScreenOptions } from '../../src/platform/stack-options';
import { errorBoundaryFor } from '../../src/platform/error-boundary';
import { GuestLanguage } from '../../src/guest/guest-language';

/** M11: an error inside (guest) keeps the rest of the app alive and offers a retry of this area. */
export const ErrorBoundary = errorBoundaryFor('guest');

/** L7: every guest screen reads in the guest's language (pt-BR included). */
export default function GuestLayout() { return <GuestLanguage><Stack screenOptions={stackScreenOptions} /></GuestLanguage>; }
