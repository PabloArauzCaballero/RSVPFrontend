import { loadProviderScreens } from '../../../src/provider/load';
import { lazyScreen } from '../../../src/platform/lazy-screen';

const MessagesScreen = lazyScreen(loadProviderScreens, (zone) => zone.MessagesScreen);

export default function Route() { return <MessagesScreen />; }
