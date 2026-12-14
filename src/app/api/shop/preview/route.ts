import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { isValidPreviewToken } from "@/lib/shop-visibility";

export const dynamic = "force-dynamic";

/**
 * GET /api/shop/preview?token=…  → this browser can see the hidden shop (Draft Mode cookie).
 * GET /api/shop/preview?exit=1    → back to the public view.
 */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const draft = await draftMode();

  if (params.has("exit")) {
    draft.disable();
    redirect("/");
  }
  if (!isValidPreviewToken(params.get("token") ?? "")) {
    return new Response("Invalid preview link", { status: 401 });
  }
  draft.enable();
  redirect("/shop");
}
