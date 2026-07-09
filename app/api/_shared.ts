import { isAuthorized, unauthorized } from "@/lib/auth";
import { ensureAppReady } from "@/lib/app-ready";

export async function requireApiAuth(request: Request) {
  if (!isAuthorized(request.headers)) return unauthorized();
  await ensureAppReady();
  return null;
}

export async function readJson(request: Request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function badRequest(error: unknown) {
  const message = error instanceof Error ? error.message : "Bad request";
  return Response.json({ error: message }, { status: 400 });
}
