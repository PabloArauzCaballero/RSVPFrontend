import { oldMarketplaceRedirect } from "../../../../lib/old-marketplace-redirect";

/** The guest's old marketplace address: a redirect to the invitation (lib/old-marketplace-redirect.ts). */
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { readonly params: Promise<{ readonly slug: string }> }): Promise<Response> {
  const { slug } = await params;
  return oldMarketplaceRedirect(slug, request.url);
}
