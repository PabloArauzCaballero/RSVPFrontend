import { DesignEditorScreen } from '../../src/host/design-editor-screen.native';
import { useHostRoute } from '../../src/platform/route';

/**
 * L4: the native editor of iOS and Android drawn on the web (react-native-web), development builds only, so a real Chrome can
 * measure and photograph it against the contract mock (`e2e/editor-nativo.spec.ts`). It is NOT evidence of iOS or Android: the
 * simulator and the device are checked separately. `/diseno` on the web keeps the web editor.
 */
export default function NativeEditorDemo() { const { celebrationId, onNavigate } = useHostRoute(); return <DesignEditorScreen celebrationId={celebrationId} onNavigate={onNavigate} />; }
