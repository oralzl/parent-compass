import fs from "node:fs";
import path from "node:path";
import { ensureAppReady } from "../lib/app-ready";
import { getActiveChild } from "../lib/db";
import { databaseUrl, loadLocalEnv, localAuthToken } from "../lib/env";

async function main() {
  const cwd = process.cwd();
  fs.mkdirSync(path.join(cwd, "data"), { recursive: true });
  loadLocalEnv(cwd);

  await ensureAppReady();
  const activeChild = await getActiveChild();

  console.log("Local app is ready.");
  console.log(`Database: ${databaseUrl()}`);
  console.log(`Active child: ${activeChild?.name_or_nickname ?? "none"}`);
  console.log(`Token auth: ${localAuthToken() ? "enabled" : "disabled"}`);
  console.log("Run web audit view: npm run dev");
  console.log("Optional demo data: npm run db:seed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
