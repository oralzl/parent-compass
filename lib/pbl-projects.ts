import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { createRawLog, deleteRawLog, getChild, getInsight, getRawLog, type JsonRecord } from "./db";
import { pblProjectStatuses, type PblProjectStatus } from "./domain";
export { pblProjectStatuses, type PblProjectStatus };

export const recordFieldTypes = [
  "text",
  "textarea",
  "number",
  "scale",
  "select",
  "multiselect",
  "date",
  "image",
  "file"
] as const;

export type RecordFieldType = (typeof recordFieldTypes)[number];

export type RecordFieldOption = string | { value: string; label?: string };

export type RecordField = {
  id: string;
  label: string;
  type: RecordFieldType;
  required?: boolean;
  ai_hint?: string;
  min?: number;
  max?: number;
  options?: RecordFieldOption[];
};

export type RecordSchema = {
  version: number;
  title?: string;
  fields: RecordField[];
};

export type PblProjectAsset = {
  path: string;
  kind?: "prompt" | "generated" | "source" | "handout" | "other";
  note?: string;
};

export type PblProject = {
  id: string;
  title: string;
  status: PblProjectStatus;
  child_id: string;
  created_at: string;
  updated_at: string;
  tags: string[];
  linked_raw_log_ids: string[];
  linked_insight_ids: string[];
  assets: PblProjectAsset[];
};

export type PblRecord = {
  record_id: string;
  project_id: string;
  schema_version: number;
  submission_index: number;
  submitted_at: string;
  session_label?: string | null;
  answers: JsonRecord;
  raw_log_id: string;
  created_by: string;
};

export type PblProjectRead = {
  project: PblProject;
  record_schema: RecordSchema;
  plan_markdown?: string;
  records?: PblRecord[];
  linked_raw_logs?: Array<Awaited<ReturnType<typeof getRawLog>>>;
  linked_insights?: Array<Awaited<ReturnType<typeof getInsight>>>;
};

type FsOptions = {
  rootDir?: string;
};

export type GetPblProjectOptions = FsOptions & {
  include_plan?: boolean;
  include_records?: "none" | "recent" | "all";
  include_raw_logs?: boolean;
  include_insights?: boolean;
};

export type CreatePblProjectInput = {
  title: string;
  child_id: string;
  status?: PblProjectStatus;
  slug?: string;
  tags?: string[];
  linked_raw_log_ids?: string[];
  linked_insight_ids?: string[];
  assets?: PblProjectAsset[];
  plan_markdown: string;
  record_schema: RecordSchema;
};

export type AppendPblRecordInput = {
  answers: JsonRecord;
  submitted_at?: string;
  session_label?: string | null;
  created_by?: string;
};

function projectRoot(options: FsOptions = {}) {
  return path.resolve(process.cwd(), options.rootDir ?? process.env.PBL_PROJECTS_DIR ?? "pbl-projects");
}

function projectDir(projectId: string, options: FsOptions = {}) {
  return path.join(projectRoot(options), projectId);
}

function projectJsonPath(projectId: string, options: FsOptions = {}) {
  return path.join(projectDir(projectId, options), "project.json");
}

function assertRecord(value: unknown, name: string): asserts value is JsonRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${name} must be an object`);
}

function requireNonEmptyString(value: unknown, name: string) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${name} is required`);
  return value.trim();
}

function assertStatus(value: string): asserts value is PblProjectStatus {
  if (!pblProjectStatuses.includes(value as PblProjectStatus)) {
    throw new Error(`status must be one of ${pblProjectStatuses.join(", ")}`);
  }
}

function assertUniqueStrings(values: string[], name: string) {
  const seen = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) throw new Error(`${name} contains duplicate id: ${value}`);
    seen.add(value);
  }
}

function normalizeStringArray(values: unknown[] | undefined, name: string) {
  const normalized = (values ?? []).map((value) => requireNonEmptyString(value, name));
  assertUniqueStrings(normalized, name);
  return normalized;
}

function optionValue(option: RecordFieldOption) {
  return typeof option === "string" ? option : option.value;
}

function validateRecordSchema(schema: RecordSchema) {
  assertRecord(schema, "record_schema");
  if (!Number.isInteger(schema.version) || schema.version < 1) throw new Error("record_schema.version must be a positive integer");
  if (!Array.isArray(schema.fields)) throw new Error("record_schema.fields must be an array");
  const ids = new Set<string>();
  for (const field of schema.fields) {
    assertRecord(field, "record_schema.fields[]");
    const fieldId = requireNonEmptyString(field.id, "field.id");
    requireNonEmptyString(field.label, "field.label");
    if (!recordFieldTypes.includes(field.type as RecordFieldType)) throw new Error(`field.type is invalid for ${fieldId}`);
    if (ids.has(fieldId)) throw new Error(`record_schema contains duplicate field id: ${fieldId}`);
    ids.add(fieldId);
    if ((field.type === "select" || field.type === "multiselect") && (!field.options || !field.options.length)) {
      throw new Error(`${fieldId} options are required`);
    }
  }
}

function isEmptyAnswer(value: unknown) {
  return value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);
}

function validateAnswers(schema: RecordSchema, answers: JsonRecord) {
  for (const field of schema.fields) {
    const value = answers[field.id];
    if (field.required && isEmptyAnswer(value)) throw new Error(`${field.id} is required`);
    if (isEmptyAnswer(value)) continue;

    if (field.type === "number" || field.type === "scale") {
      if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${field.id} must be a number`);
      if (field.min !== undefined && value < field.min) throw new Error(`${field.id} must be at least ${field.min}`);
      if (field.max !== undefined && value > field.max) throw new Error(`${field.id} must be at most ${field.max}`);
      continue;
    }

    if (field.type === "multiselect") {
      if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
        throw new Error(`${field.id} must be an array of strings`);
      }
      const allowed = new Set((field.options ?? []).map(optionValue));
      if (allowed.size && value.some((item) => !allowed.has(item))) throw new Error(`${field.id} contains invalid option`);
      continue;
    }

    if (typeof value !== "string") throw new Error(`${field.id} must be a string`);
    if (field.type === "select") {
      const allowed = new Set((field.options ?? []).map(optionValue));
      if (allowed.size && !allowed.has(value)) throw new Error(`${field.id} contains invalid option`);
    }
  }
}

async function readJsonFile<T>(filePath: string) {
  return JSON.parse(await fs.readFile(filePath, "utf8")) as T;
}

async function writeJsonFile(filePath: string, value: unknown) {
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

async function readProject(projectId: string, options: FsOptions = {}) {
  try {
    return await readJsonFile<PblProject>(projectJsonPath(projectId, options));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function writeProject(project: PblProject, options: FsOptions = {}) {
  await writeJsonFile(projectJsonPath(project.id, options), project);
  return project;
}

async function readRecords(projectId: string, options: FsOptions = {}) {
  const filePath = path.join(projectDir(projectId, options), "records.jsonl");
  try {
    const content = await fs.readFile(filePath, "utf8");
    return content
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => JSON.parse(line) as PblRecord);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function shortHash(value: string) {
  return crypto.createHash("sha1").update(value).digest("hex").slice(0, 6);
}

async function uniqueProjectId(title: string, requestedSlug: string | undefined, options: FsOptions) {
  const date = new Date().toISOString().slice(0, 10);
  const base = slugify(requestedSlug ?? title) || `${date}-pbl-${shortHash(title)}`;
  let candidate = base;
  let suffix = 2;
  while (true) {
    try {
      await fs.access(projectDir(candidate, options));
      candidate = `${base}-${suffix}`;
      suffix += 1;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return candidate;
      throw error;
    }
  }
}

async function validateLinkedSources(childId: string, rawLogIds: string[], insightIds: string[]) {
  for (const rawLogId of rawLogIds) {
    const rawLog = await getRawLog(rawLogId);
    if (!rawLog) throw new Error(`RawLog not found: ${rawLogId}`);
    if (rawLog.child_id !== childId) throw new Error(`RawLog ${rawLogId} does not belong to child ${childId}`);
  }
  for (const insightId of insightIds) {
    const insight = await getInsight(insightId);
    if (!insight) throw new Error(`Insight not found: ${insightId}`);
    if (insight.child_id !== childId) throw new Error(`Insight ${insightId} does not belong to child ${childId}`);
  }
}

export async function createPblProject(input: CreatePblProjectInput, options: FsOptions = {}) {
  const title = requireNonEmptyString(input.title, "title");
  const childId = requireNonEmptyString(input.child_id, "child_id");
  const child = await getChild(childId);
  if (!child) throw new Error(`Child not found: ${childId}`);
  const status = input.status ?? "planned";
  assertStatus(status);
  const planMarkdown = requireNonEmptyString(input.plan_markdown, "plan_markdown");
  validateRecordSchema(input.record_schema);
  const linkedRawLogIds = normalizeStringArray(input.linked_raw_log_ids, "linked_raw_log_ids");
  const linkedInsightIds = normalizeStringArray(input.linked_insight_ids, "linked_insight_ids");
  await validateLinkedSources(childId, linkedRawLogIds, linkedInsightIds);

  const id = await uniqueProjectId(title, input.slug, options);
  const dir = projectDir(id, options);
  const timestamp = new Date().toISOString();
  const project: PblProject = {
    id,
    title,
    status,
    child_id: childId,
    created_at: timestamp,
    updated_at: timestamp,
    tags: (input.tags ?? []).map((tag) => String(tag).trim()).filter(Boolean),
    linked_raw_log_ids: linkedRawLogIds,
    linked_insight_ids: linkedInsightIds,
    assets: input.assets ?? []
  };

  await fs.mkdir(path.join(dir, "assets", "prompts"), { recursive: true });
  await fs.mkdir(path.join(dir, "assets", "generated"), { recursive: true });
  await fs.mkdir(path.join(dir, "assets", "source"), { recursive: true });
  await fs.mkdir(path.join(dir, "assets", "handouts"), { recursive: true });
  await fs.writeFile(path.join(dir, "plan.md"), planMarkdown.endsWith("\n") ? planMarkdown : `${planMarkdown}\n`);
  await writeJsonFile(path.join(dir, "project.json"), project);
  await writeJsonFile(path.join(dir, "records.schema.json"), input.record_schema);
  await fs.writeFile(path.join(dir, "records.jsonl"), "");
  return project;
}

export async function listPblProjects(options: FsOptions = {}) {
  try {
    const entries = await fs.readdir(projectRoot(options), { withFileTypes: true });
    const projects = await Promise.all(
      entries
        .filter((entry) => entry.isDirectory())
        .map(async (entry) => readProject(entry.name, options))
    );
    return projects
      .filter((project): project is PblProject => Boolean(project))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

export async function getPblProject(projectId: string, options: GetPblProjectOptions = {}) {
  const project = await readProject(projectId, options);
  if (!project) return null;
  const dir = projectDir(project.id, options);
  const recordSchema = await readJsonFile<RecordSchema>(path.join(dir, "records.schema.json"));
  const result: PblProjectRead = {
    project,
    record_schema: recordSchema
  };
  if (options.include_plan) result.plan_markdown = await fs.readFile(path.join(dir, "plan.md"), "utf8");
  if (options.include_records && options.include_records !== "none") {
    const records = await readRecords(project.id, options);
    result.records = options.include_records === "recent" ? records.slice(-10) : records;
  }
  if (options.include_raw_logs) {
    result.linked_raw_logs = await Promise.all(project.linked_raw_log_ids.map((id) => getRawLog(id, true)));
  }
  if (options.include_insights) {
    result.linked_insights = await Promise.all(project.linked_insight_ids.map((id) => getInsight(id, true)));
  }
  return result;
}

function renderAnswer(value: unknown) {
  if (Array.isArray(value)) return value.join("、");
  if (value && typeof value === "object") return JSON.stringify(value);
  return String(value ?? "");
}

function rawLogContent(project: PblProject, schema: RecordSchema, record: Omit<PblRecord, "raw_log_id">) {
  const rows = schema.fields
    .filter((field) => !isEmptyAnswer(record.answers[field.id]))
    .map((field) => `${field.label}：${renderAnswer(record.answers[field.id])}`);
  return [`[PBL: ${project.title}] ${record.session_label ?? `第 ${record.submission_index} 次记录`}`, "", ...rows].join("\n");
}

export async function appendPblRecord(projectId: string, input: AppendPblRecordInput, options: FsOptions = {}) {
  assertRecord(input.answers, "answers");
  const project = await readProject(projectId, options);
  if (!project) throw new Error(`PBL project not found: ${projectId}`);
  const schema = await readJsonFile<RecordSchema>(path.join(projectDir(project.id, options), "records.schema.json"));
  validateRecordSchema(schema);
  validateAnswers(schema, input.answers);

  const records = await readRecords(project.id, options);
  const submittedAt = input.submitted_at ?? new Date().toISOString();
  const submittedAtMs = Date.parse(submittedAt);
  if (Number.isNaN(submittedAtMs)) throw new Error("submitted_at must be an ISO date string");
  const recordId = `rec_${submittedAt.replace(/\D/g, "").slice(0, 14)}_${shortHash(`${project.id}:${records.length}:${submittedAt}`)}`;
  const pendingRecord: Omit<PblRecord, "raw_log_id"> = {
    record_id: recordId,
    project_id: project.id,
    schema_version: schema.version,
    submission_index: records.length + 1,
    submitted_at: submittedAt,
    session_label: input.session_label ?? null,
    answers: input.answers,
    created_by: input.created_by ?? "local-agent"
  };
  const rawLog = await createRawLog({
    child_id: project.child_id,
    content: rawLogContent(project, schema, pendingRecord),
    recorded_at: submittedAtMs,
    source: "manual_web",
    scene: `PBL:${project.title}`,
    metadata: {
      source_system: "pbl_project",
      project_id: project.id,
      record_id: recordId,
      schema_version: schema.version,
      answers: input.answers
    }
  });
  const record: PblRecord = {
    ...pendingRecord,
    raw_log_id: rawLog.id
  };
  try {
    await fs.appendFile(path.join(projectDir(project.id, options), "records.jsonl"), `${JSON.stringify(record)}\n`);
    const nextProject: PblProject = {
      ...project,
      updated_at: new Date().toISOString(),
      linked_raw_log_ids: project.linked_raw_log_ids.includes(rawLog.id)
        ? project.linked_raw_log_ids
        : [...project.linked_raw_log_ids, rawLog.id]
    };
    await writeProject(nextProject, options);
    return { project: nextProject, record, raw_log: rawLog };
  } catch (error) {
    await deleteRawLog(rawLog.id);
    throw error;
  }
}

export async function linkPblInsight(projectId: string, insightId: string, options: FsOptions = {}) {
  const project = await readProject(projectId, options);
  if (!project) throw new Error(`PBL project not found: ${projectId}`);
  const insight = await getInsight(insightId);
  if (!insight) throw new Error(`Insight not found: ${insightId}`);
  if (insight.child_id !== project.child_id) throw new Error(`Insight ${insightId} does not belong to child ${project.child_id}`);
  const nextProject: PblProject = {
    ...project,
    updated_at: new Date().toISOString(),
    linked_insight_ids: project.linked_insight_ids.includes(insightId)
      ? project.linked_insight_ids
      : [...project.linked_insight_ids, insightId]
  };
  return writeProject(nextProject, options);
}

export async function updatePblProjectStatus(projectId: string, status: PblProjectStatus, options: FsOptions = {}) {
  assertStatus(status);
  const project = await readProject(projectId, options);
  if (!project) throw new Error(`PBL project not found: ${projectId}`);
  return writeProject({ ...project, status, updated_at: new Date().toISOString() }, options);
}
