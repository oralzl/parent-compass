import fs from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";
import { and, eq, gte, isNull, like, lte, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import {
  attachments,
  childTechTreeNodeFlags,
  children,
  insights,
  insightTechTreeNodeLinks,
  pblOpportunities,
  rawLogs
} from "../db/schema";
import { databaseUrl } from "./env";
import {
  childTechTreeFlagTypes,
  dimensions,
  insightStatuses,
  pblStatuses,
  rawLogSources,
  type ChildTechTreeFlagType,
  type Dimension
} from "./domain";
import { id, now, parseJson, stringifyJson } from "./json";
import { assertActiveTechTreeNodes, getTechTreeData } from "./tech-tree";

export type JsonRecord = Record<string, unknown>;

export type ChildInput = {
  name_or_nickname: string;
  birthday?: string | null;
  notes?: string | null;
  is_active?: boolean;
};

export type RawLogInput = {
  child_id: string;
  content: string;
  occurred_at?: number | null;
  recorded_at?: number | null;
  source?: string;
  scene?: string | null;
  participants?: unknown;
  metadata?: JsonRecord;
};

export type AttachmentInput = {
  owner_type: "raw_log";
  owner_id: string;
  file_path: string;
  media_type: "image" | "video" | "audio" | "document" | "other";
  note?: string | null;
};

export type InsightInput = {
  child_id: string;
  source_log_ids: string[];
  source_log_snapshots?: unknown[];
  primary_dimension: string;
  secondary_dimensions?: string[];
  title: string;
  evidence: string;
  interpretation: string;
  follow_up_observation: string;
  status?: string;
  generated_by: string;
  model?: string | null;
  generated_at?: number | null;
};

export type PblInput = {
  child_id: string;
  source_insight_ids: string[];
  source_insight_snapshots?: unknown[];
  title: string;
  why_now: string;
  suggested_next_step: string;
  materials?: unknown[];
  risk_or_caution: string;
  status?: string;
  generated_by: string;
  model?: string | null;
  generated_at?: number | null;
};

export type ChildTechTreeFlagInput = {
  node_id: string;
  type: ChildTechTreeFlagType;
};

export type ChildTechTreeDerivedStatus =
  | "proximal"
  | "direct"
  | "recurring"
  | "evidenced"
  | "not_relevant"
  | "unmapped";

function ensureDataDir() {
  const url = databaseUrl();
  if (!url.startsWith("file:")) return;
  const filePath = url.replace(/^file:/, "");
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
}

export function getDb() {
  ensureDataDir();
  const client = createClient({ url: databaseUrl() });
  return drizzle(client);
}

export async function migrate() {
  const db = getDb();
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS children (
      id TEXT PRIMARY KEY,
      name_or_nickname TEXT NOT NULL,
      birthday TEXT,
      notes TEXT,
      is_active INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      deleted_at INTEGER
    )
  `);
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS raw_logs (
      id TEXT PRIMARY KEY,
      child_id TEXT NOT NULL,
      content TEXT NOT NULL,
      occurred_at INTEGER,
      recorded_at INTEGER NOT NULL,
      source TEXT NOT NULL,
      scene TEXT,
      participants TEXT,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      deleted_at INTEGER
    )
  `);
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS attachments (
      id TEXT PRIMARY KEY,
      owner_type TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      file_path TEXT NOT NULL,
      media_type TEXT NOT NULL,
      note TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      deleted_at INTEGER
    )
  `);
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS insights (
      id TEXT PRIMARY KEY,
      child_id TEXT NOT NULL,
      source_log_ids TEXT NOT NULL,
      source_log_snapshots TEXT NOT NULL,
      primary_dimension TEXT NOT NULL,
      secondary_dimensions TEXT NOT NULL DEFAULT '[]',
      title TEXT NOT NULL,
      evidence TEXT NOT NULL,
      interpretation TEXT NOT NULL,
      follow_up_observation TEXT NOT NULL,
      status TEXT NOT NULL,
      generated_by TEXT NOT NULL,
      model TEXT,
      generated_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      deleted_at INTEGER
    )
  `);
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS pbl_opportunities (
      id TEXT PRIMARY KEY,
      child_id TEXT NOT NULL,
      source_insight_ids TEXT NOT NULL,
      source_insight_snapshots TEXT NOT NULL,
      title TEXT NOT NULL,
      why_now TEXT NOT NULL,
      suggested_next_step TEXT NOT NULL,
      materials TEXT NOT NULL DEFAULT '[]',
      risk_or_caution TEXT NOT NULL,
      status TEXT NOT NULL,
      generated_by TEXT NOT NULL,
      model TEXT,
      generated_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      deleted_at INTEGER
    )
  `);
  await db.run(sql`CREATE INDEX IF NOT EXISTS idx_raw_logs_child ON raw_logs(child_id)`);
  await db.run(sql`CREATE INDEX IF NOT EXISTS idx_raw_logs_recorded ON raw_logs(recorded_at)`);
  await db.run(sql`CREATE INDEX IF NOT EXISTS idx_insights_child ON insights(child_id)`);
  await db.run(sql`CREATE INDEX IF NOT EXISTS idx_insights_dimension ON insights(primary_dimension)`);
  await db.run(sql`CREATE INDEX IF NOT EXISTS idx_pbl_child ON pbl_opportunities(child_id)`);
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS child_tech_tree_node_flags (
      id TEXT PRIMARY KEY,
      child_id TEXT NOT NULL,
      node_id TEXT NOT NULL,
      type TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      UNIQUE(child_id, node_id)
    )
  `);
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS insight_tech_tree_node_links (
      id TEXT PRIMARY KEY,
      insight_id TEXT NOT NULL,
      node_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      UNIQUE(insight_id, node_id)
    )
  `);
  await db.run(sql`CREATE INDEX IF NOT EXISTS idx_child_tech_tree_node_flags_child ON child_tech_tree_node_flags(child_id)`);
  await db.run(sql`CREATE INDEX IF NOT EXISTS idx_child_tech_tree_node_flags_type ON child_tech_tree_node_flags(type)`);
  await db.run(sql`CREATE INDEX IF NOT EXISTS idx_insight_tech_tree_node_links_insight ON insight_tech_tree_node_links(insight_id)`);
  await db.run(sql`CREATE INDEX IF NOT EXISTS idx_insight_tech_tree_node_links_node ON insight_tech_tree_node_links(node_id)`);
}

function requireString(value: unknown, name: string) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${name} is required`);
  }
  return value.trim();
}

function validateOneOf<T extends readonly string[]>(value: string, allowed: T, name: string) {
  if (!allowed.includes(value)) throw new Error(`${name} is invalid`);
  return value as T[number];
}

function toRawLog(row: typeof rawLogs.$inferSelect) {
  return {
    id: row.id,
    child_id: row.childId,
    content: row.content,
    occurred_at: row.occurredAt,
    recorded_at: row.recordedAt,
    source: row.source,
    scene: row.scene,
    participants: parseJson(row.participants, null),
    metadata: parseJson<JsonRecord>(row.metadata, {}),
    created_at: row.createdAt,
    updated_at: row.updatedAt,
    deleted_at: row.deletedAt
  };
}

function toChild(row: typeof children.$inferSelect) {
  return {
    id: row.id,
    name_or_nickname: row.nameOrNickname,
    birthday: row.birthday,
    notes: row.notes,
    is_active: row.isActive,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
    deleted_at: row.deletedAt
  };
}

function toAttachment(row: typeof attachments.$inferSelect) {
  return {
    id: row.id,
    owner_type: row.ownerType,
    owner_id: row.ownerId,
    file_path: row.filePath,
    media_type: row.mediaType,
    note: row.note,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
    deleted_at: row.deletedAt
  };
}

function toInsight(row: typeof insights.$inferSelect) {
  return {
    id: row.id,
    child_id: row.childId,
    source_log_ids: parseJson<string[]>(row.sourceLogIds, []),
    source_log_snapshots: parseJson<unknown[]>(row.sourceLogSnapshots, []),
    primary_dimension: row.primaryDimension,
    secondary_dimensions: parseJson<string[]>(row.secondaryDimensions, []),
    title: row.title,
    evidence: row.evidence,
    interpretation: row.interpretation,
    follow_up_observation: row.followUpObservation,
    status: row.status,
    generated_by: row.generatedBy,
    model: row.model,
    generated_at: row.generatedAt,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
    deleted_at: row.deletedAt
  };
}

function toPbl(row: typeof pblOpportunities.$inferSelect) {
  return {
    id: row.id,
    child_id: row.childId,
    source_insight_ids: parseJson<string[]>(row.sourceInsightIds, []),
    source_insight_snapshots: parseJson<unknown[]>(row.sourceInsightSnapshots, []),
    title: row.title,
    why_now: row.whyNow,
    suggested_next_step: row.suggestedNextStep,
    materials: parseJson<unknown[]>(row.materials, []),
    risk_or_caution: row.riskOrCaution,
    status: row.status,
    generated_by: row.generatedBy,
    model: row.model,
    generated_at: row.generatedAt,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
    deleted_at: row.deletedAt
  };
}

function toChildTechTreeFlag(row: typeof childTechTreeNodeFlags.$inferSelect) {
  return {
    id: row.id,
    child_id: row.childId,
    node_id: row.nodeId,
    type: row.type as ChildTechTreeFlagType,
    created_at: row.createdAt,
    updated_at: row.updatedAt
  };
}

function toInsightTechTreeLink(row: typeof insightTechTreeNodeLinks.$inferSelect) {
  return {
    id: row.id,
    insight_id: row.insightId,
    node_id: row.nodeId,
    created_at: row.createdAt,
    updated_at: row.updatedAt
  };
}

function assertNoDuplicateIds(values: string[], label: string) {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  values.forEach((value) => {
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  });
  if (duplicates.size) throw new Error(`${label} contains duplicate ids: ${[...duplicates].join(", ")}`);
}

export async function createChild(input: ChildInput) {
  const db = getDb();
  const timestamp = now();
  if (input.is_active) {
    await db.update(children).set({ isActive: false, updatedAt: timestamp });
  }
  const row = {
    id: id(),
    nameOrNickname: requireString(input.name_or_nickname, "name_or_nickname"),
    birthday: input.birthday ?? null,
    notes: input.notes ?? null,
    isActive: input.is_active ?? false,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null
  };
  await db.insert(children).values(row);
  return toChild(row);
}

export async function listChildren() {
  const db = getDb();
  const rows = await db.select().from(children).where(isNull(children.deletedAt));
  return rows.map(toChild);
}

export async function getActiveChild() {
  const db = getDb();
  const [active] = await db
    .select()
    .from(children)
    .where(and(eq(children.isActive, true), isNull(children.deletedAt)))
    .limit(1);
  if (active) return toChild(active);
  const [first] = await db.select().from(children).where(isNull(children.deletedAt)).limit(1);
  return first ? toChild(first) : null;
}

export async function getChild(childId: string, includeDeleted = false) {
  const db = getDb();
  const filters = [eq(children.id, childId)];
  if (!includeDeleted) filters.push(isNull(children.deletedAt));
  const [row] = await db.select().from(children).where(and(...filters)).limit(1);
  return row ? toChild(row) : null;
}

export async function updateChild(childId: string, input: Partial<ChildInput>) {
  const db = getDb();
  const timestamp = now();
  if (input.is_active) {
    await db.update(children).set({ isActive: false, updatedAt: timestamp });
  }
  await db
    .update(children)
    .set({
      nameOrNickname: input.name_or_nickname,
      birthday: input.birthday,
      notes: input.notes,
      isActive: input.is_active,
      updatedAt: timestamp
    })
    .where(eq(children.id, childId));
  const [row] = await db.select().from(children).where(eq(children.id, childId)).limit(1);
  return row ? toChild(row) : null;
}

export async function deleteChild(childId: string) {
  const db = getDb();
  await db.update(children).set({ deletedAt: now(), updatedAt: now() }).where(eq(children.id, childId));
}

export async function createRawLog(input: RawLogInput) {
  const db = getDb();
  const timestamp = now();
  const source = validateOneOf(input.source ?? "manual_web", rawLogSources, "source");
  const row = {
    id: id(),
    childId: requireString(input.child_id, "child_id"),
    content: requireString(input.content, "content"),
    occurredAt: input.occurred_at ?? null,
    recordedAt: input.recorded_at ?? timestamp,
    source,
    scene: input.scene ?? null,
    participants: input.participants == null ? null : stringifyJson(input.participants),
    metadata: stringifyJson(input.metadata ?? {}),
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null
  };
  await db.insert(rawLogs).values(row);
  return toRawLog(row);
}

type RawLogListParams = URLSearchParams | Record<string, string | number | undefined>;

function getParam(params: RawLogListParams, key: string) {
  if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
  const value = params[key];
  if (value === undefined) return undefined;
  return String(value);
}

function metadataValueMatches(metadata: JsonRecord, key: string, expected: string) {
  const value = metadata[key];
  if (value === undefined || value === null) return false;
  return String(value) === expected;
}

function sortedUniqueIds(ids: string[]) {
  return [...new Set(ids)].sort();
}

function sameSourceSignature(left: string[], right: string[]) {
  const normalizedLeft = sortedUniqueIds(left);
  const normalizedRight = sortedUniqueIds(right);
  return (
    normalizedLeft.length === normalizedRight.length &&
    normalizedLeft.every((sourceId, index) => sourceId === normalizedRight[index])
  );
}

function validateProvidedSnapshots(snapshots: unknown[] | undefined, sourceIds: string[], label: string) {
  if (snapshots === undefined) return undefined;
  if (snapshots.length !== sourceIds.length) {
    throw new Error(`${label} snapshots must match source ids length.`);
  }
  if (snapshots.some((snapshot) => snapshot === null || snapshot === undefined)) {
    throw new Error(`${label} snapshots cannot contain null sources.`);
  }
  return snapshots;
}

async function resolveRawLogSnapshots(childId: string, sourceLogIds: string[], providedSnapshots?: unknown[]) {
  const snapshots = validateProvidedSnapshots(providedSnapshots, sourceLogIds, "RawLog source");
  const sourceLogs = await Promise.all(sourceLogIds.map((sourceId) => getRawLog(sourceId)));
  sourceLogs.forEach((sourceLog, index) => {
    const sourceId = sourceLogIds[index];
    if (!sourceLog) throw new Error(`RawLog source not found: ${sourceId}`);
    if (sourceLog.child_id !== childId) {
      throw new Error(`RawLog source ${sourceId} does not belong to child ${childId}.`);
    }
  });
  return snapshots ?? sourceLogs;
}

async function resolveInsightSnapshots(childId: string, sourceInsightIds: string[], providedSnapshots?: unknown[]) {
  const snapshots = validateProvidedSnapshots(providedSnapshots, sourceInsightIds, "Insight source");
  const sourceInsights = await Promise.all(sourceInsightIds.map((sourceId) => getInsight(sourceId)));
  sourceInsights.forEach((sourceInsight, index) => {
    const sourceId = sourceInsightIds[index];
    if (!sourceInsight) throw new Error(`Insight source not found: ${sourceId}`);
    if (sourceInsight.child_id !== childId) {
      throw new Error(`Insight source ${sourceId} does not belong to child ${childId}.`);
    }
  });
  return snapshots ?? sourceInsights;
}

export async function listRawLogs(params: RawLogListParams = {}) {
  const db = getDb();
  const filters = [isNull(rawLogs.deletedAt)];
  const childId = getParam(params, "child_id");
  const from = getParam(params, "from");
  const to = getParam(params, "to");
  const source = getParam(params, "source");
  const scene = getParam(params, "scene");
  const q = getParam(params, "q");
  const importMarker = getParam(params, "import_marker");
  const importBatch = getParam(params, "import_batch");
  const sourceMemoryId = getParam(params, "source_memory_id");
  const sourceSystem = getParam(params, "source_system");
  if (childId) filters.push(eq(rawLogs.childId, childId));
  if (from) filters.push(gte(rawLogs.recordedAt, Number(from)));
  if (to) filters.push(lte(rawLogs.recordedAt, Number(to)));
  if (source) filters.push(eq(rawLogs.source, source));
  if (scene) filters.push(eq(rawLogs.scene, scene));
  if (q) filters.push(like(rawLogs.content, `%${q}%`));

  const rows = await db
    .select()
    .from(rawLogs)
    .where(and(...filters))
    .orderBy(sql`${rawLogs.recordedAt} desc`);
  const mapped = rows.map(toRawLog).filter((log) => {
    if (importMarker && !metadataValueMatches(log.metadata, "import_marker", importMarker)) return false;
    if (importBatch && !metadataValueMatches(log.metadata, "import_batch", importBatch)) return false;
    if (sourceMemoryId && !metadataValueMatches(log.metadata, "source_memory_id", sourceMemoryId)) return false;
    if (sourceSystem && !metadataValueMatches(log.metadata, "source_system", sourceSystem)) return false;
    return true;
  });
  const allInsights = (await db.select().from(insights).where(isNull(insights.deletedAt))).map(toInsight);
  const allPbl = (await db.select().from(pblOpportunities).where(isNull(pblOpportunities.deletedAt))).map(toPbl);
  return mapped.map((log) => {
    const linkedInsights = allInsights.filter((insight) => insight.source_log_ids.includes(log.id));
    const linkedInsightIds = new Set(linkedInsights.map((insight) => insight.id));
    const linkedPbl = allPbl.filter((pbl) =>
      pbl.source_insight_ids.some((insightId) => linkedInsightIds.has(insightId))
    );
    return {
      ...log,
      insight_count: linkedInsights.length,
      pbl_opportunity_count: linkedPbl.length,
      linked_insights: linkedInsights
    };
  });
}

export async function getRawLog(rawLogId: string, includeDeleted = false) {
  const db = getDb();
  const filters = [eq(rawLogs.id, rawLogId)];
  if (!includeDeleted) filters.push(isNull(rawLogs.deletedAt));
  const [row] = await db.select().from(rawLogs).where(and(...filters)).limit(1);
  return row ? toRawLog(row) : null;
}

export async function updateRawLog(rawLogId: string, input: Partial<RawLogInput>) {
  const db = getDb();
  await db
    .update(rawLogs)
    .set({
      content: input.content,
      occurredAt: input.occurred_at,
      recordedAt: input.recorded_at ?? undefined,
      source: input.source,
      scene: input.scene,
      participants: input.participants == null ? undefined : stringifyJson(input.participants),
      metadata: input.metadata == null ? undefined : stringifyJson(input.metadata),
      updatedAt: now()
    })
    .where(eq(rawLogs.id, rawLogId));
  return getRawLog(rawLogId);
}

export async function deleteRawLog(rawLogId: string) {
  const db = getDb();
  await db.update(rawLogs).set({ deletedAt: now(), updatedAt: now() }).where(eq(rawLogs.id, rawLogId));
}

export async function createAttachment(input: AttachmentInput) {
  const db = getDb();
  const timestamp = now();
  const row = {
    id: id(),
    ownerType: input.owner_type,
    ownerId: input.owner_id,
    filePath: requireString(input.file_path, "file_path"),
    mediaType: input.media_type,
    note: input.note ?? null,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null
  };
  await db.insert(attachments).values(row);
  return toAttachment(row);
}

export async function createInsight(input: InsightInput) {
  const db = getDb();
  const timestamp = now();
  const primary = validateOneOf(input.primary_dimension, dimensions, "primary_dimension");
  const secondary = (input.secondary_dimensions ?? []).filter((dimension): dimension is Dimension =>
    dimensions.includes(dimension as Dimension)
  );
  const status = validateOneOf(input.status ?? "draft", insightStatuses, "status");
  const childId = requireString(input.child_id, "child_id");
  const snapshots = await resolveRawLogSnapshots(childId, input.source_log_ids, input.source_log_snapshots);
  const row = {
    id: id(),
    childId,
    sourceLogIds: stringifyJson(input.source_log_ids),
    sourceLogSnapshots: stringifyJson(snapshots),
    primaryDimension: primary,
    secondaryDimensions: stringifyJson(secondary),
    title: requireString(input.title, "title"),
    evidence: requireString(input.evidence, "evidence"),
    interpretation: requireString(input.interpretation, "interpretation"),
    followUpObservation: requireString(input.follow_up_observation, "follow_up_observation"),
    status,
    generatedBy: requireString(input.generated_by, "generated_by"),
    model: input.model ?? null,
    generatedAt: input.generated_at ?? timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null
  };
  await db.insert(insights).values(row);
  return toInsight(row);
}

export async function listInsights(params: URLSearchParams | Record<string, string | undefined> = {}) {
  const db = getDb();
  const get = (key: string) => (params instanceof URLSearchParams ? params.get(key) ?? undefined : params[key]);
  const filters = [isNull(insights.deletedAt)];
  const childId = get("child_id");
  const primary = get("primary_dimension");
  const status = get("status");
  const sourceLogId = get("source_log_id");
  const q = get("q");
  if (childId) filters.push(eq(insights.childId, childId));
  if (primary) filters.push(eq(insights.primaryDimension, primary));
  if (status) filters.push(eq(insights.status, status));
  if (sourceLogId) filters.push(like(insights.sourceLogIds, `%"${sourceLogId}"%`));
  if (q) {
    filters.push(
      or(
        like(insights.title, `%${q}%`),
        like(insights.evidence, `%${q}%`),
        like(insights.interpretation, `%${q}%`),
        like(insights.followUpObservation, `%${q}%`)
      )!
    );
  }
  const rows = await db
    .select()
    .from(insights)
    .where(and(...filters))
    .orderBy(sql`${insights.generatedAt} desc`);
  const mapped = rows.map(toInsight);
  return Promise.all(
    mapped.map(async (insight) => ({
      ...insight,
      current_source_logs: await Promise.all(
        insight.source_log_ids.map((sourceId) => getRawLog(sourceId, true))
      )
    }))
  );
}

export async function getInsight(insightId: string, includeDeleted = false) {
  const db = getDb();
  const filters = [eq(insights.id, insightId)];
  if (!includeDeleted) filters.push(isNull(insights.deletedAt));
  const [row] = await db.select().from(insights).where(and(...filters)).limit(1);
  return row ? toInsight(row) : null;
}

export async function updateInsight(insightId: string, input: Partial<InsightInput>) {
  const db = getDb();
  await db
    .update(insights)
    .set({
      primaryDimension: input.primary_dimension,
      secondaryDimensions: input.secondary_dimensions == null ? undefined : stringifyJson(input.secondary_dimensions),
      title: input.title,
      evidence: input.evidence,
      interpretation: input.interpretation,
      followUpObservation: input.follow_up_observation,
      status: input.status,
      generatedBy: input.generated_by,
      model: input.model,
      generatedAt: input.generated_at ?? undefined,
      updatedAt: now()
    })
    .where(eq(insights.id, insightId));
  return getInsight(insightId);
}

export async function deleteInsight(insightId: string) {
  const db = getDb();
  await db.update(insights).set({ deletedAt: now(), updatedAt: now() }).where(eq(insights.id, insightId));
}

export async function createPblOpportunity(input: PblInput) {
  const db = getDb();
  const timestamp = now();
  const status = validateOneOf(input.status ?? "draft", pblStatuses, "status");
  const childId = requireString(input.child_id, "child_id");
  const snapshots = await resolveInsightSnapshots(childId, input.source_insight_ids, input.source_insight_snapshots);
  const row = {
    id: id(),
    childId,
    sourceInsightIds: stringifyJson(input.source_insight_ids),
    sourceInsightSnapshots: stringifyJson(snapshots),
    title: requireString(input.title, "title"),
    whyNow: requireString(input.why_now, "why_now"),
    suggestedNextStep: requireString(input.suggested_next_step, "suggested_next_step"),
    materials: stringifyJson(input.materials ?? []),
    riskOrCaution: requireString(input.risk_or_caution, "risk_or_caution"),
    status,
    generatedBy: requireString(input.generated_by, "generated_by"),
    model: input.model ?? null,
    generatedAt: input.generated_at ?? timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null
  };
  await db.insert(pblOpportunities).values(row);
  return toPbl(row);
}

export async function upsertPblOpportunityBySourceSignature(input: PblInput) {
  const childId = requireString(input.child_id, "child_id");
  const title = requireString(input.title, "title");
  const existing = (await listPblOpportunities({ child_id: childId, q: title })).filter(
    (item) => item.title === title && sameSourceSignature(item.source_insight_ids, input.source_insight_ids)
  );
  if (existing[0]) {
    return {
      action: "existing" as const,
      item: existing[0],
      duplicate_count: existing.length
    };
  }
  return {
    action: "created" as const,
    item: await createPblOpportunity(input),
    duplicate_count: 0
  };
}

export async function listPblOpportunities(params: URLSearchParams | Record<string, string | undefined> = {}) {
  const db = getDb();
  const get = (key: string) => (params instanceof URLSearchParams ? params.get(key) ?? undefined : params[key]);
  const filters = [isNull(pblOpportunities.deletedAt)];
  const childId = get("child_id");
  const status = get("status");
  const sourceInsightId = get("source_insight_id");
  const q = get("q");
  if (childId) filters.push(eq(pblOpportunities.childId, childId));
  if (status) filters.push(eq(pblOpportunities.status, status));
  if (sourceInsightId) filters.push(like(pblOpportunities.sourceInsightIds, `%"${sourceInsightId}"%`));
  if (q) {
    filters.push(
      or(
        like(pblOpportunities.title, `%${q}%`),
        like(pblOpportunities.whyNow, `%${q}%`),
        like(pblOpportunities.suggestedNextStep, `%${q}%`),
        like(pblOpportunities.materials, `%${q}%`)
      )!
    );
  }
  const rows = await db
    .select()
    .from(pblOpportunities)
    .where(and(...filters))
    .orderBy(sql`${pblOpportunities.generatedAt} desc`);
  const mapped = rows.map(toPbl);
  return Promise.all(
    mapped.map(async (pbl) => ({
      ...pbl,
      current_source_insights: await Promise.all(
        pbl.source_insight_ids.map((sourceId) => getInsight(sourceId, true))
      )
    }))
  );
}

export async function getPblOpportunity(pblId: string, includeDeleted = false) {
  const db = getDb();
  const filters = [eq(pblOpportunities.id, pblId)];
  if (!includeDeleted) filters.push(isNull(pblOpportunities.deletedAt));
  const [row] = await db.select().from(pblOpportunities).where(and(...filters)).limit(1);
  return row ? toPbl(row) : null;
}

export async function updatePblOpportunity(pblId: string, input: Partial<PblInput>) {
  const db = getDb();
  await db
    .update(pblOpportunities)
    .set({
      title: input.title,
      whyNow: input.why_now,
      suggestedNextStep: input.suggested_next_step,
      materials: input.materials == null ? undefined : stringifyJson(input.materials),
      riskOrCaution: input.risk_or_caution,
      status: input.status,
      generatedBy: input.generated_by,
      model: input.model,
      generatedAt: input.generated_at ?? undefined,
      updatedAt: now()
    })
    .where(eq(pblOpportunities.id, pblId));
  return getPblOpportunity(pblId);
}

export async function deletePblOpportunity(pblId: string) {
  const db = getDb();
  await db.update(pblOpportunities).set({ deletedAt: now(), updatedAt: now() }).where(eq(pblOpportunities.id, pblId));
}

async function requireExistingChild(childId: string) {
  const child = await getChild(requireString(childId, "child_id"));
  if (!child) throw new Error(`Child not found: ${childId}`);
  return child;
}

function normalizeFlagType(type: string) {
  return validateOneOf(type, childTechTreeFlagTypes, "type");
}

export async function listChildTechTreeFlags(childId: string) {
  const db = getDb();
  await requireExistingChild(childId);
  const rows = await db
    .select()
    .from(childTechTreeNodeFlags)
    .where(eq(childTechTreeNodeFlags.childId, childId))
    .orderBy(sql`${childTechTreeNodeFlags.updatedAt} desc`);
  return rows.map(toChildTechTreeFlag);
}

export async function upsertChildTechTreeFlags(childId: string, flags: ChildTechTreeFlagInput[]) {
  const db = getDb();
  await requireExistingChild(childId);
  assertNoDuplicateIds(flags.map((flag) => flag.node_id), "flags");
  assertActiveTechTreeNodes(flags.map((flag) => flag.node_id));
  const timestamp = now();
  for (const flag of flags) {
    const nodeId = requireString(flag.node_id, "node_id");
    const type = normalizeFlagType(flag.type);
    await db.run(sql`
      INSERT INTO child_tech_tree_node_flags (id, child_id, node_id, type, created_at, updated_at)
      VALUES (${id()}, ${childId}, ${nodeId}, ${type}, ${timestamp}, ${timestamp})
      ON CONFLICT(child_id, node_id)
      DO UPDATE SET type = excluded.type, updated_at = ${timestamp}
    `);
  }
  return listChildTechTreeFlags(childId);
}

export async function deleteChildTechTreeFlags(childId: string, nodeIds: string[]) {
  const db = getDb();
  await requireExistingChild(childId);
  assertNoDuplicateIds(nodeIds, "node_ids");
  for (const nodeId of nodeIds) {
    await db.run(sql`
      DELETE FROM child_tech_tree_node_flags
      WHERE child_id = ${childId} AND node_id = ${requireString(nodeId, "node_id")}
    `);
  }
  return listChildTechTreeFlags(childId);
}

export async function replaceChildTechTreeFlagsByType(
  childId: string,
  type: ChildTechTreeFlagType,
  nodeIds: string[]
) {
  const db = getDb();
  await requireExistingChild(childId);
  const normalizedType = normalizeFlagType(type);
  assertNoDuplicateIds(nodeIds, "node_ids");
  assertActiveTechTreeNodes(nodeIds);
  const existing = await listChildTechTreeFlags(childId);
  const requested = new Set(nodeIds);
  const existingByNode = new Map(existing.map((flag) => [flag.node_id, flag]));
  for (const flag of existing) {
    if (flag.type === normalizedType && !requested.has(flag.node_id)) {
      await db.run(sql`
        DELETE FROM child_tech_tree_node_flags
        WHERE child_id = ${childId} AND node_id = ${flag.node_id}
      `);
    }
  }
  const safeNodeIds = nodeIds.filter((nodeId) => {
    const existingFlag = existingByNode.get(nodeId);
    return !existingFlag || existingFlag.type === normalizedType;
  });
  await upsertChildTechTreeFlags(
    childId,
    safeNodeIds.map((nodeId) => ({ node_id: nodeId, type: normalizedType }))
  );
  return listChildTechTreeFlags(childId);
}

export async function setInsightTechTreeNodes(insightId: string, nodeIds: string[]) {
  const db = getDb();
  const insight = await getInsight(requireString(insightId, "insight_id"));
  if (!insight) throw new Error(`Insight not found: ${insightId}`);
  assertNoDuplicateIds(nodeIds, "node_ids");
  assertActiveTechTreeNodes(nodeIds);
  await db.run(sql`DELETE FROM insight_tech_tree_node_links WHERE insight_id = ${insight.id}`);
  const timestamp = now();
  for (const nodeId of nodeIds) {
    await db.run(sql`
      INSERT INTO insight_tech_tree_node_links (id, insight_id, node_id, created_at, updated_at)
      VALUES (${id()}, ${insight.id}, ${requireString(nodeId, "node_id")}, ${timestamp}, ${timestamp})
      ON CONFLICT(insight_id, node_id)
      DO UPDATE SET updated_at = ${timestamp}
    `);
  }
  return listInsightTechTreeNodeLinks(insight.id);
}

export async function listInsightTechTreeNodeLinks(insightId: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(insightTechTreeNodeLinks)
    .where(eq(insightTechTreeNodeLinks.insightId, insightId))
    .orderBy(sql`${insightTechTreeNodeLinks.createdAt} asc`);
  return rows.map(toInsightTechTreeLink);
}

export async function getChildDevelopmentMap(childId?: string) {
  const db = getDb();
  const child = childId ? await requireExistingChild(childId) : await getActiveChild();
  if (!child) throw new Error("Active child not found.");
  const techTree = getTechTreeData();
  const activeNodeIds = new Set(techTree.nodes.map((node) => node.id));
  const flags = (await listChildTechTreeFlags(child.id)).filter((flag) => activeNodeIds.has(flag.node_id));
  const flagByNode = new Map(flags.map((flag) => [flag.node_id, flag]));
  const childInsights = (await db
    .select()
    .from(insights)
    .where(and(eq(insights.childId, child.id), isNull(insights.deletedAt)))).map(toInsight)
    .filter((insight) => insight.status === "draft" || insight.status === "accepted");
  const insightById = new Map(childInsights.map((insight) => [insight.id, insight]));
  const linkRows = (await db.select().from(insightTechTreeNodeLinks)).map(toInsightTechTreeLink);
  const linksByNode = new Map<
    string,
    Array<ReturnType<typeof toInsightTechTreeLink> & { insight: ReturnType<typeof toInsight> }>
  >();
  linkRows.forEach((link) => {
    const insight = insightById.get(link.insight_id);
    if (!insight || !activeNodeIds.has(link.node_id)) return;
    const current = linksByNode.get(link.node_id) ?? [];
    current.push({ ...link, insight });
    linksByNode.set(link.node_id, current);
  });

  const groups: Record<ChildTechTreeDerivedStatus, string[]> = {
    proximal: [],
    direct: [],
    recurring: [],
    evidenced: [],
    not_relevant: [],
    unmapped: []
  };
  const nodes = techTree.nodes.map((node) => {
    const flag = flagByNode.get(node.id) ?? null;
    const insightLinks = linksByNode.get(node.id) ?? [];
    const derivedStatus: ChildTechTreeDerivedStatus =
      flag?.type === "not_relevant"
        ? "not_relevant"
        : flag?.type === "proximal"
          ? "proximal"
          : flag
            ? "direct"
            : insightLinks.length >= 2
              ? "recurring"
              : insightLinks.length === 1
                ? "evidenced"
                : "unmapped";
    groups[derivedStatus].push(node.id);
    return {
      ...node,
      flag_type: flag?.type ?? null,
      direct_flag_updated_at: flag?.updated_at ?? null,
      derived_status: derivedStatus,
      insight_links: insightLinks.map((link) => ({
        id: link.id,
        insight_id: link.insight_id,
        node_id: link.node_id,
        created_at: link.created_at,
        updated_at: link.updated_at,
        insight: {
          id: link.insight.id,
          title: link.insight.title,
          evidence: link.insight.evidence,
          interpretation: link.insight.interpretation,
          status: link.insight.status,
          primary_dimension: link.insight.primary_dimension,
          generated_at: link.insight.generated_at
        }
      }))
    };
  });

  return {
    child,
    generated_at: new Date().toISOString(),
    source: techTree.source,
    counts: {
      nodes: nodes.length,
      edges: techTree.edges.length,
      flags: flags.length,
      insight_links: [...linksByNode.values()].reduce((total, links) => total + links.length, 0)
    },
    groups,
    nodes,
    edges: techTree.edges,
    batches: techTree.batches,
    clusters: techTree.clusters
  };
}

export async function clearDemoData() {
  const db = getDb();
  const timestamp = now();
  await db
    .update(pblOpportunities)
    .set({ deletedAt: timestamp, updatedAt: timestamp })
    .where(like(pblOpportunities.sourceInsightSnapshots, "%\"demo\":true%"));
  await db
    .update(insights)
    .set({ deletedAt: timestamp, updatedAt: timestamp })
    .where(like(insights.sourceLogSnapshots, "%\"demo\":true%"));
  await db
    .update(rawLogs)
    .set({ deletedAt: timestamp, updatedAt: timestamp })
    .where(like(rawLogs.metadata, "%\"demo\":true%"));
  await db
    .update(children)
    .set({ deletedAt: timestamp, updatedAt: timestamp })
    .where(like(children.notes, "%demo%"));
}
