import { badRequest, readJson, requireApiAuth } from "@/app/api/_shared";
import { createPblOpportunity, listPblOpportunities } from "@/lib/db";

export async function GET(request: Request) {
  const auth = await requireApiAuth(request);
  if (auth) return auth;
  const { searchParams } = new URL(request.url);
  return Response.json(await listPblOpportunities(searchParams));
}

export async function POST(request: Request) {
  const auth = await requireApiAuth(request);
  if (auth) return auth;
  try {
    const body = await readJson(request);
    return Response.json(await createPblOpportunity(body), { status: 201 });
  } catch (error) {
    return badRequest(error);
  }
}
