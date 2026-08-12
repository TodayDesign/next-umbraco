import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { getContentById } from "../../lib/umbraco";

// Preview entry point. Umbraco's back-office "Preview" button opens this URL (see the
// NextjsPreviewUrlProvider on the Umbraco side). We validate the shared secret, enable
// Draft Mode, then redirect the editor to the draft renderer.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const secret = searchParams.get("secret");
  const id = searchParams.get("id");
  const culture = searchParams.get("culture") ?? "";
  // Engage segment alias the editor is previewing, forwarded by Umbraco's preview URL
  // provider (see MyDockerProject/Preview/NextjsPreview.cs).
  const segment = searchParams.get("segment") ?? "";

  // This secret is only known to this route and Umbraco (Nextjs:PreviewSecret).
  if (secret !== process.env.UMBRACO_PREVIEW_SECRET || !id) {
    return new Response("Invalid preview token", { status: 401 });
  }

  // Enable Draft Mode first so the verification fetch below can read the draft version
  // (enable() takes effect for the remainder of this request).
  const draft = await draftMode();
  draft.enable();

  // Confirm the content exists before redirecting. `id` is a GUID used only as a query
  // param — never as a redirect path — so there is no open-redirect risk here.
  const content = await getContentById(id, culture, segment);
  if (!content) {
    draft.disable();
    return new Response("Content not found", { status: 404 });
  }

  const params = new URLSearchParams({ id });
  if (culture) {
    params.set("culture", culture);
  }
  if (segment) {
    params.set("segment", segment);
  }

  redirect(`/draft?${params.toString()}`);
}
