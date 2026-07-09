import { badRequest, readJson, requireApiAuth } from "@/app/api/_shared";
import { deletePblOpportunity, updatePblOpportunity } from "@/lib/db";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(request);
  if (auth) return auth;
  try {
    const { id } = await context.params;
    const body = await readJson(request);
    const result = await updatePblOpportunity(id, body);
    return result ? Response.json(result) : Response.json({ error: "Not found" }, { status: 404 });
  } catch (error) {
    return badRequest(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(request);
  if (auth) return auth;
  const { id } = await context.params;
  await deletePblOpportunity(id);
  return Response.json({ ok: true });
}
