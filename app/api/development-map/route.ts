import { badRequest, requireApiAuth } from "@/app/api/_shared";
import { getChildDevelopmentMap } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireApiAuth(request);
  if (auth) return auth;
  try {
    const { searchParams } = new URL(request.url);
    return Response.json(await getChildDevelopmentMap(searchParams.get("child_id") ?? undefined));
  } catch (error) {
    return badRequest(error);
  }
}
