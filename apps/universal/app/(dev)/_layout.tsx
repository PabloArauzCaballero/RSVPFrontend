import { Stack } from 'expo-router';
import { stackScreenOptions } from '../../src/platform/stack-options';
import { isDevBuild } from '../../src/platform/build-mode';
import NotFound from '../+not-found';

/**
 * L7: the design demos (/arranque, /catalogo, /editor-nativo, /identidad, /movimiento) exist only in development builds. An exported web build or a
 * store build answers them with the same "page does not exist" screen as any unknown address.
 */
export default function DevLayout() { return isDevBuild() ? <Stack screenOptions={stackScreenOptions} /> : <NotFound />; }
