import { loadLocalEnv } from "../lib/env";
import { clearDemoData, migrate } from "../lib/db";

async function main() {
  loadLocalEnv();
  await migrate();
  await clearDemoData();
  console.log("Demo data soft-deleted.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
