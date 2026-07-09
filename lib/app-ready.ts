import { createChild, listChildren, migrate, updateChild } from "./db";

export const DEFAULT_CHILD_NAME = "默认孩子";

let migratePromise: Promise<void> | null = null;
let readyChain: Promise<void> = Promise.resolve();

export async function ensureAppReady() {
  const next = readyChain.then(prepareApp, prepareApp);
  readyChain = next.catch(() => {});
  await next;
}

async function prepareApp() {
  await ensureMigrated();
  const children = await listChildren();
  if (!children.length) {
    await createChild({
      name_or_nickname: DEFAULT_CHILD_NAME,
      is_active: true
    });
    return;
  }
  if (!children.some((child) => child.is_active)) {
    await updateChild(children[0].id, { is_active: true });
  }
}

async function ensureMigrated() {
  migratePromise ??= migrate().catch((error) => {
    migratePromise = null;
    throw error;
  });
  await migratePromise;
}
