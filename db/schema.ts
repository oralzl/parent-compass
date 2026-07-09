import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const children = sqliteTable("children", {
  id: text("id").primaryKey(),
  nameOrNickname: text("name_or_nickname").notNull(),
  birthday: text("birthday"),
  notes: text("notes"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  deletedAt: integer("deleted_at")
});

export const rawLogs = sqliteTable("raw_logs", {
  id: text("id").primaryKey(),
  childId: text("child_id").notNull(),
  content: text("content").notNull(),
  occurredAt: integer("occurred_at"),
  recordedAt: integer("recorded_at").notNull(),
  source: text("source").notNull(),
  scene: text("scene"),
  participants: text("participants"),
  metadata: text("metadata").notNull().default("{}"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  deletedAt: integer("deleted_at")
});

export const attachments = sqliteTable("attachments", {
  id: text("id").primaryKey(),
  ownerType: text("owner_type").notNull(),
  ownerId: text("owner_id").notNull(),
  filePath: text("file_path").notNull(),
  mediaType: text("media_type").notNull(),
  note: text("note"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  deletedAt: integer("deleted_at")
});

export const insights = sqliteTable("insights", {
  id: text("id").primaryKey(),
  childId: text("child_id").notNull(),
  sourceLogIds: text("source_log_ids").notNull(),
  sourceLogSnapshots: text("source_log_snapshots").notNull(),
  primaryDimension: text("primary_dimension").notNull(),
  secondaryDimensions: text("secondary_dimensions").notNull().default("[]"),
  title: text("title").notNull(),
  evidence: text("evidence").notNull(),
  interpretation: text("interpretation").notNull(),
  followUpObservation: text("follow_up_observation").notNull(),
  status: text("status").notNull(),
  generatedBy: text("generated_by").notNull(),
  model: text("model"),
  generatedAt: integer("generated_at").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  deletedAt: integer("deleted_at")
});

export const pblOpportunities = sqliteTable("pbl_opportunities", {
  id: text("id").primaryKey(),
  childId: text("child_id").notNull(),
  sourceInsightIds: text("source_insight_ids").notNull(),
  sourceInsightSnapshots: text("source_insight_snapshots").notNull(),
  title: text("title").notNull(),
  whyNow: text("why_now").notNull(),
  suggestedNextStep: text("suggested_next_step").notNull(),
  materials: text("materials").notNull().default("[]"),
  riskOrCaution: text("risk_or_caution").notNull(),
  status: text("status").notNull(),
  generatedBy: text("generated_by").notNull(),
  model: text("model"),
  generatedAt: integer("generated_at").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  deletedAt: integer("deleted_at")
});

export const childTechTreeNodeFlags = sqliteTable(
  "child_tech_tree_node_flags",
  {
    id: text("id").primaryKey(),
    childId: text("child_id").notNull(),
    nodeId: text("node_id").notNull(),
    type: text("type").notNull(),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull()
  },
  (table) => ({
    childNodeUnique: uniqueIndex("idx_child_tech_tree_node_flags_unique").on(table.childId, table.nodeId)
  })
);

export const insightTechTreeNodeLinks = sqliteTable(
  "insight_tech_tree_node_links",
  {
    id: text("id").primaryKey(),
    insightId: text("insight_id").notNull(),
    nodeId: text("node_id").notNull(),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull()
  },
  (table) => ({
    insightNodeUnique: uniqueIndex("idx_insight_tech_tree_node_links_unique").on(table.insightId, table.nodeId)
  })
);
