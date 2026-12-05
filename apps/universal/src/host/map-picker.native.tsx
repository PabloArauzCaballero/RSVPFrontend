import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Keyboard, Modal, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { ShouldStartLoadRequest } from "react-native-webview/lib/WebViewTypes";
import type { MapPlace } from "@rsvp/api-client";
import { MAP_BRIDGE, mapEmbedUrl, parseMapToNative, startFromQuery } from "@rsvp/celebration-theme/model";
import { Button, overlayAnimation, useColors } from "@rsvp/ui";
import { radius, spacing } from "@rsvp/design-tokens";
import { publicSiteOrigin } from "../platform/site-origin";
import { useMapConfig } from "../platform/map-config";
import { useT } from "../platform/providers";
import { mapDialogLayout } from "./map-dialog-layout";
import type { MapPickerProps } from "./map-picker";
import { PlaceSearch } from "./place-search";
import { Notice, useStyles } from "./ui";

/**
 * iOS and Android: the map is the site's own page (`/mapa/incrustado`, Leaflet with OpenStreetMap) in a web view, because the app has
 * no map library. The pin stays in the middle and the host moves the map under it. The search runs here, with the host's session,
 * and only tells the page where to centre: the session token never enters the web view. The page reports its centre as it moves;
 * «Listo» saves the latest one. The web view loads only the site's origin; anything else is refused.
 *
 * Layout (V12, V14): the dialog has a fixed height and the map takes what the search leaves, so it is always in sight; the results are
 * a short list that scrolls on its own, with the place the map shows marked. Whenever the map's box is measured again (first layout,
 * results appearing, rotation) and when the keyboard closes, the page is told to measure itself, so it never paints only a part.
 */

export const MAP_PICKER_AVAILABLE = true;

const ZOOM_PLACE = 17;
const NO_INSETS = { top: 0, bottom: 0 } as const;
const SAME_PLACE = 0.001;

export function MapPicker({ initial, query, area, onPick, onClose }: MapPickerProps): ReactNode {
  const t = useT();
  const { searchEnabled } = useMapConfig();
  const styles = useStyles();
  const palette = useColors();
  const { height } = useWindowDimensions();
  // The modal covers the status bar and the home indicator: the dialog stays inside the safe area (no provider: no insets).
  const insets = useContext(SafeAreaInsetsContext) ?? NO_INSETS;
  const origin = publicSiteOrigin();
  const web = useRef<WebView>(null);
  const centre = useRef<{ lat: number; lng: number } | null>(initial ? { lat: initial.lat, lng: initial.lng } : null);
  const shownPlace = useRef<MapPlace | null>(null);
  const [text, setText] = useState(query);
  const [chosenId, setChosenId] = useState<string | undefined>(undefined);
  const [phase, setPhase] = useState<"loading" | "ready" | "failed">("loading");
  /** The host has a point to save: the place already marked, a search result or a move of the map. */
  const [hasPoint, setHasPoint] = useState(initial !== null);
  const start = startFromQuery(initial ? { lat: String(initial.lat), lng: String(initial.lng) } : {});
  const url = useRef(mapEmbedUrl(origin, start)).current;

  const post = useCallback((message: Record<string, unknown>): void => { web.current?.postMessage(JSON.stringify({ bridge: MAP_BRIDGE, ...message })); }, []);
  const resize = useCallback((): void => post({ type: "resize" }), [post]);
  // The keyboard of the search covers part of the screen; when it closes the web view has its full size again.
  useEffect(() => {
    const subscription = Keyboard.addListener("keyboardDidHide", resize);
    return () => subscription.remove();
  }, [resize]);

  const show = useCallback((place: MapPlace): void => {
    shownPlace.current = place;
    centre.current = { ...place.point };
    setChosenId(place.id);
    setHasPoint(true);
    post({ type: "center", lat: place.point.lat, lng: place.point.lng, zoom: ZOOM_PLACE });
  }, [post]);
  const onMessage = useCallback((event: WebViewMessageEvent): void => {
    const message = parseMapToNative(event.nativeEvent.data);
    if (!message) return;
    if (message.type === "ready") { setPhase("ready"); resize(); }
    else if (message.type === "unavailable") setPhase("failed");
    else { centre.current = { lat: message.lat, lng: message.lng }; setHasPoint(true); }
  }, [resize]);
  // Only the site's own page may load in this web view: another address is never opened here.
  const onShould = useCallback((request: ShouldStartLoadRequest): boolean => request.url === url || request.url.startsWith(`${origin}${new URL(url).pathname}`), [origin, url]);
  const confirm = (): void => {
    const point = centre.current;
    if (!point) return;
    const place = shownPlace.current;
    const onPlace = place !== null && Math.abs(place.point.lat - point.lat) <= SAME_PLACE && Math.abs(place.point.lng - point.lng) <= SAME_PLACE;
    onPick(point, ...(onPlace ? [place] : []));
  };
  const layout = mapDialogLayout(height - insets.top - insets.bottom);

  const search = (
    <PlaceSearch label={t("host.location.search")} placeholder={t("host.location.searchPlaceholder")} value={text} onChange={setText}
      onPick={show} onFirstResult={show} area={area} selectedId={chosenId} compact testID="map-search" buttonTestID="map-search-go" />
  );
  const map = (
    <View onLayout={resize} style={[layout.short ? { height: layout.mapMin } : { flex: 1, minHeight: layout.mapMin }, { borderRadius: radius.md, overflow: "hidden", borderWidth: 1, borderColor: palette.border }]}>
      <WebView
        ref={web} testID="map-webview" accessible accessibilityLabel={t("host.location.mapLabel")} source={{ uri: url }} originWhitelist={[origin]}
        onShouldStartLoadWithRequest={onShould} onMessage={onMessage} onError={() => setPhase("failed")} onHttpError={() => setPhase("failed")}
        javaScriptEnabled domStorageEnabled allowFileAccess={false} allowUniversalAccessFromFileURLs={false} setSupportMultipleWindows={false}
        mixedContentMode="never" sharedCookiesEnabled={false} thirdPartyCookiesEnabled={false} allowsLinkPreview={false} nestedScrollEnabled
        textZoom={100}
      />
    </View>
  );
  const notice = phase === "failed" ? <Notice kind="error">{t(searchEnabled ? "host.location.mapUnavailable" : "host.location.mapUnavailableNoSearch")}</Notice> : null;
  const hint = <Text style={styles.muted}>{t("host.location.hint")}</Text>;

  return (
    <Modal visible transparent animationType={overlayAnimation("fade")} onRequestClose={onClose}>
      <View style={[styles.overlay, { paddingTop: spacing[4] + insets.top, paddingBottom: spacing[4] + insets.bottom }]}>
        <View accessibilityViewIsModal role="dialog" aria-modal aria-label={t("host.location.pickerTitle")} testID="map-picker"
          style={[styles.dialog, { maxWidth: layout.width, height: layout.height, padding: spacing[4], gap: spacing[3] }]}>
          <Text accessibilityRole="header" style={styles.subtitle}>{t("host.location.pickerTitle")}</Text>
          {layout.short ? (
            // A landscape phone has no room for a map beside the search: everything scrolls and the map keeps a usable height.
            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: spacing[3] }} keyboardShouldPersistTaps="handled" nestedScrollEnabled>{search}{notice}{map}{hint}</ScrollView>
          ) : (
            <>{search}{notice}{map}{hint}</>
          )}
          <View style={{ flexDirection: "row", gap: spacing[2] }}>
            <View style={{ flex: 1 }}><Button variant="secondary" icon="close" block onPress={onClose} testID="map-cancel">{t("host.location.cancel")}</Button></View>
            <View style={{ flex: 1 }}><Button icon="check" block state={hasPoint ? "default" : "disabled"} onPress={confirm} testID="map-use">{t("host.location.use")}</Button></View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
