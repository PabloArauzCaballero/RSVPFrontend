import { useLocalSearchParams } from "expo-router";
import { PartnerRedirectScreen } from "../../../src/partner/partner-redirect-screen";

/** `/r/{listingId}`: hands the partner link to the public site's redirector (never a 404). */
export default function PartnerRedirectRoute() {
  const { listingId } = useLocalSearchParams<{ listingId?: string }>();
  return <PartnerRedirectScreen listingId={typeof listingId === "string" ? listingId : ""} />;
}
