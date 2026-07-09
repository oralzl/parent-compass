import { localAuthToken } from "./env";

export function isAuthEnabled() {
  return Boolean(localAuthToken());
}

export function isAuthorized(headers: Headers) {
  const configured = localAuthToken();
  if (!configured) return true;
  return headers.get("authorization") === `Bearer ${configured}`;
}

export function unauthorized() {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}
