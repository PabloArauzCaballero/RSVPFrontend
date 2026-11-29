import { Stack } from 'expo-router';
import { stackScreenOptions } from '../../src/platform/stack-options';
import { errorBoundaryFor } from '../../src/platform/error-boundary';

/** M11: an error inside (auth) keeps the rest of the app alive and offers a retry of this area. */
export const ErrorBoundary = errorBoundaryFor('auth');

export default function AuthLayout() { return <Stack screenOptions={stackScreenOptions} />; }
