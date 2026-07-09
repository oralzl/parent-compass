import { badRequest, readJson, requireApiAuth } from "@/app/api/_shared";
import { createChild, listChildren } from "@/lib/db";

export async function GET(request: Request) {
  const auth = await requireApiAuth(request);
  if (auth) return auth;
  return Response.json(await listChildren());
}

export async function POST(request: Request) {
  const auth = await requireApiAuth(request);
  if (auth) return auth;
  try {
    const body = await readJson(request);
    return Response.json(await createChild(body), { status: 201 });
  } catch (error) {
    return badRequest(error);
  }
}
