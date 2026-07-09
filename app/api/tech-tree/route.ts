import { getTechTreeData } from "@/lib/tech-tree";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  try {
    return Response.json(getTechTreeData(url.searchParams.get("dimension") ?? undefined));
  } catch {
    return Response.json({ error: "Invalid dimension" }, { status: 400 });
  }
}
