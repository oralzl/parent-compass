import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  createChild,
  createInsight,
  createPblOpportunity,
  createRawLog,
  deleteChild,
  deleteChildTechTreeFlags,
  deleteInsight,
  deletePblOpportunity,
  deleteRawLog,
  getActiveChild,
  getChildDevelopmentMap,
  listChildren,
  listInsights,
  listPblOpportunities,
  listRawLogs,
  replaceChildTechTreeFlagsByType,
  setInsightTechTreeNodes,
  updateChild,
  upsertChildTechTreeFlags,
  upsertPblOpportunityBySourceSignature
} from "../lib/db";
import { ensureAppReady } from "../lib/app-ready";
import { loadLocalEnv } from "../lib/env";
import { childTechTreeFlagTypes, dimensions, insightStatuses, pblStatuses, rawLogSources } from "../lib/domain";
import {
  appendPblRecord,
  createPblProject,
  getPblProject,
  linkPblInsight,
  listPblProjects,
  pblProjectStatuses,
  recordFieldTypes,
  updatePblProjectStatus
} from "../lib/pbl-projects";
import { getTechTreeNodeWithNeighbors, listTechTreeNodes } from "../lib/tech-tree";

loadLocalEnv();

const server = new McpServer(
  {
    name: "parenting-compass-local",
    version: "0.1.0"
  },
  {
    instructions:
      "本地养育罗盘 MCP。用于读写本机 SQLite 中的养育日志、养育洞察和微项目机会。不要伪造孩子观察；没有明确 raw 内容时只写测试日志。"
  }
);

function jsonContent(data: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(data, null, 2)
      }
    ]
  };
}

function compactParams(input: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined && value !== null && value !== "")
  ) as Record<string, string | number | undefined>;
}

function compactStringParams(input: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(input)
      .filter(([, value]) => value !== undefined && value !== null && value !== "")
      .map(([key, value]) => [key, String(value)])
  ) as Record<string, string | undefined>;
}

async function childIdOrActive(childId?: string) {
  if (childId) return childId;
  const child = await getActiveChild();
  if (!child) throw new Error("No active child exists. Create or seed a child first.");
  return child.id;
}

const timestampInput = z.union([z.number(), z.string()]).nullable().optional();
const pblRecordSchemaInput = z.object({
  version: z.number().int().positive(),
  title: z.string().optional(),
  fields: z.array(
    z.object({
      id: z.string().min(1),
      label: z.string().min(1),
      type: z.enum(recordFieldTypes),
      required: z.boolean().optional(),
      ai_hint: z.string().optional(),
      min: z.number().optional(),
      max: z.number().optional(),
      options: z
        .array(
          z.union([
            z.string(),
            z.object({
              value: z.string(),
              label: z.string().optional()
            })
          ])
        )
        .optional()
    })
  )
});

function parseTimestamp(value: string | number | null | undefined, name: string) {
  if (value === undefined || value === null) return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error(`${name} must be a finite timestamp.`);
    return value;
  }
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) throw new Error(`${name} must be a millisecond timestamp or ISO date string.`);
  return parsed;
}

function withRawLogList(items: Awaited<ReturnType<typeof listRawLogs>>, limit?: number) {
  return {
    items: limit ? items.slice(0, limit) : items,
    total: items.length
  };
}

function duplicateImportMarkers(rawLogs: Awaited<ReturnType<typeof listRawLogs>>) {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const rawLog of rawLogs) {
    const marker = rawLog.metadata.import_marker;
    if (typeof marker !== "string" || !marker) continue;
    if (seen.has(marker)) duplicates.add(marker);
    seen.add(marker);
  }
  return [...duplicates];
}

server.registerTool(
  "get_active_child",
  {
    title: "Get active child",
    description: "读取当前 active child。"
  },
  async () => {
    await ensureAppReady();
    return jsonContent(await getActiveChild());
  }
);

server.registerTool(
  "list_children",
  {
    title: "List children",
    description: "列出未删除的孩子档案。"
  },
  async () => {
    await ensureAppReady();
    return jsonContent(await listChildren());
  }
);

server.registerTool(
  "create_child",
  {
    title: "Create child",
    description: "创建一个孩子档案。设置 is_active=true 时会自动取消其他 active child。",
    inputSchema: {
      name_or_nickname: z.string().min(1),
      birthday: z.string().nullable().optional(),
      notes: z.string().nullable().optional(),
      is_active: z.boolean().optional()
    }
  },
  async (input) => {
    await ensureAppReady();
    return jsonContent(await createChild(input));
  }
);

server.registerTool(
  "update_child",
  {
    title: "Update child",
    description: "更新孩子档案。设置 is_active=true 时会自动取消其他 active child。",
    inputSchema: {
      id: z.string().min(1),
      name_or_nickname: z.string().min(1).optional(),
      birthday: z.string().nullable().optional(),
      notes: z.string().nullable().optional(),
      is_active: z.boolean().optional()
    }
  },
  async (input) => {
    await ensureAppReady();
    const { id, ...updates } = input;
    const result = await updateChild(id, updates);
    if (!result) throw new Error(`Child not found: ${id}`);
    return jsonContent(result);
  }
);

server.registerTool(
  "set_active_child",
  {
    title: "Set active child",
    description: "把指定孩子设为当前 active child，后续不传 child_id 的写入会默认落到这个孩子。",
    inputSchema: {
      id: z.string().min(1)
    }
  },
  async (input) => {
    await ensureAppReady();
    const result = await updateChild(input.id, { is_active: true });
    if (!result) throw new Error(`Child not found: ${input.id}`);
    return jsonContent(result);
  }
);

server.registerTool(
  "delete_child",
  {
    title: "Delete child",
    description: "软删除孩子档案。不会物理删除已有日志、洞察或微项目机会。",
    inputSchema: {
      id: z.string().min(1)
    }
  },
  async (input) => {
    await ensureAppReady();
    await deleteChild(input.id);
    return jsonContent({ ok: true, id: input.id });
  }
);

server.registerTool(
  "create_raw_log",
  {
    title: "Create raw log",
    description: "写入一条养育日志。child_id 可省略，默认写入当前 active child。",
    inputSchema: {
      child_id: z.string().optional(),
      content: z.string().min(1),
      occurred_at: timestampInput,
      recorded_at: timestampInput,
      source: z.enum(rawLogSources).optional(),
      scene: z.string().nullable().optional(),
      participants: z.unknown().optional(),
      metadata: z.record(z.string(), z.unknown()).optional()
    }
  },
  async (input) => {
    await ensureAppReady();
    const result = await createRawLog({
      ...input,
      child_id: await childIdOrActive(input.child_id),
      occurred_at: parseTimestamp(input.occurred_at, "occurred_at"),
      recorded_at: parseTimestamp(input.recorded_at, "recorded_at"),
      source: input.source ?? "import"
    });
    return jsonContent(result);
  }
);

server.registerTool(
  "list_raw_logs",
  {
    title: "List raw logs",
    description:
      "读取养育日志，支持 child_id/q/source/scene/from/to/limit 和 metadata 来源字段筛选。返回 { items, total }。",
    inputSchema: {
      child_id: z.string().optional(),
      q: z.string().optional(),
      source: z.enum(rawLogSources).optional(),
      scene: z.string().optional(),
      from: z.string().optional(),
      to: z.string().optional(),
      limit: z.number().int().positive().max(500).optional(),
      import_marker: z.string().optional(),
      import_batch: z.string().optional(),
      source_memory_id: z.string().optional(),
      source_system: z.string().optional()
    }
  },
  async (input) => {
    await ensureAppReady();
    const { limit, ...filters } = input;
    const items = await listRawLogs(compactParams(filters));
    return jsonContent(withRawLogList(items, limit));
  }
);

server.registerTool(
  "upsert_raw_log_by_marker",
  {
    title: "Upsert raw log by marker",
    description: "按 metadata.import_marker 幂等写入养育日志。marker 已存在时返回 existing，不重复创建。",
    inputSchema: {
      import_marker: z.string().min(1),
      child_id: z.string().optional(),
      content: z.string().min(1),
      occurred_at: timestampInput,
      recorded_at: timestampInput,
      source: z.enum(rawLogSources).optional(),
      scene: z.string().nullable().optional(),
      participants: z.unknown().optional(),
      metadata: z.record(z.string(), z.unknown()).optional()
    }
  },
  async (input) => {
    await ensureAppReady();
    const childId = await childIdOrActive(input.child_id);
    const existing = await listRawLogs(
      compactParams({
        child_id: childId,
        import_marker: input.import_marker
      })
    );
    if (existing[0]) {
      return jsonContent({
        action: "existing",
        item: existing[0],
        duplicate_count: existing.length
      });
    }

    const result = await createRawLog({
      child_id: childId,
      content: input.content,
      occurred_at: parseTimestamp(input.occurred_at, "occurred_at"),
      recorded_at: parseTimestamp(input.recorded_at, "recorded_at"),
      source: input.source ?? "import",
      scene: input.scene,
      participants: input.participants,
      metadata: {
        ...(input.metadata ?? {}),
        import_marker: input.import_marker
      }
    });
    return jsonContent({
      action: "created",
      item: result,
      duplicate_count: 0
    });
  }
);

server.registerTool(
  "import_agentmemory_snapshot",
  {
    title: "Import agentmemory snapshot",
    description:
      "把 agentmemory 检索到的正文快照幂等写入养育日志，并规范保存 source_memory_id、source_title、source_file 等来源 metadata。",
    inputSchema: {
      child_id: z.string().optional(),
      source_memory_id: z.string().min(1),
      source_title: z.string().min(1),
      content: z.string().min(1),
      import_marker: z.string().optional(),
      import_batch: z.string().optional(),
      source_file: z.string().optional(),
      source_sha256: z.string().optional(),
      source_bytes: z.number().int().nonnegative().optional(),
      source_excerpt_kind: z.string().optional(),
      occurred_at: timestampInput,
      recorded_at: timestampInput,
      scene: z.string().nullable().optional(),
      participants: z.unknown().optional(),
      metadata: z.record(z.string(), z.unknown()).optional()
    }
  },
  async (input) => {
    await ensureAppReady();
    const marker =
      input.import_marker ??
      (input.import_batch
        ? `agentmemory:${input.import_batch}:${input.source_memory_id}`
        : `agentmemory:${input.source_memory_id}`);
    const childId = await childIdOrActive(input.child_id);
    const existing = await listRawLogs(
      compactParams({
        child_id: childId,
        import_marker: marker
      })
    );
    if (existing[0]) {
      return jsonContent({
        action: "existing",
        item: existing[0],
        duplicate_count: existing.length
      });
    }

    const result = await createRawLog({
      child_id: childId,
      content: input.content,
      occurred_at: parseTimestamp(input.occurred_at, "occurred_at"),
      recorded_at: parseTimestamp(input.recorded_at, "recorded_at"),
      source: "import",
      scene: input.scene,
      participants: input.participants,
      metadata: {
        ...(input.metadata ?? {}),
        import_marker: marker,
        import_batch: input.import_batch,
        source_system: "agentmemory",
        source_memory_id: input.source_memory_id,
        source_title: input.source_title,
        source_file: input.source_file,
        source_sha256: input.source_sha256,
        source_bytes: input.source_bytes,
        source_excerpt_kind: input.source_excerpt_kind ?? "agentmemory-snapshot",
        imported_at: new Date().toISOString()
      }
    });
    return jsonContent({
      action: "created",
      item: result,
      duplicate_count: 0
    });
  }
);

server.registerTool(
  "inspect_database",
  {
    title: "Inspect database",
    description:
      "返回 agent 友好的数据库状态摘要：active child、未删除数据数量、raw log source/source_system 统计和重复 import_marker。"
  },
  async () => {
    await ensureAppReady();
    const [activeChild, children, rawLogs, insights, pblOpportunities] = await Promise.all([
      getActiveChild(),
      listChildren(),
      listRawLogs(),
      listInsights(),
      listPblOpportunities()
    ]);
    const sourceCounts = Object.fromEntries(rawLogSources.map((source) => [source, 0]));
    const sourceSystemCounts: Record<string, number> = {};
    for (const rawLog of rawLogs) {
      sourceCounts[rawLog.source] = (sourceCounts[rawLog.source] ?? 0) + 1;
      const sourceSystem = rawLog.metadata.source_system;
      if (typeof sourceSystem === "string" && sourceSystem) {
        sourceSystemCounts[sourceSystem] = (sourceSystemCounts[sourceSystem] ?? 0) + 1;
      }
    }
    return jsonContent({
      active_child: activeChild,
      counts: {
        children: children.length,
        raw_logs: rawLogs.length,
        insights: insights.length,
        pbl_opportunities: pblOpportunities.length
      },
      raw_log_source_counts: sourceCounts,
      raw_log_source_system_counts: sourceSystemCounts,
      duplicate_import_markers: duplicateImportMarkers(rawLogs)
    });
  }
);

server.registerTool(
  "delete_raw_log",
  {
    title: "Delete raw log",
    description: "软删除一条养育日志。不会物理删除数据。",
    inputSchema: {
      id: z.string().min(1)
    }
  },
  async (input) => {
    await ensureAppReady();
    await deleteRawLog(input.id);
    return jsonContent({ ok: true, id: input.id });
  }
);

server.registerTool(
  "create_insight",
  {
    title: "Create insight",
    description: "写入一条养育洞察。会基于 source_log_ids 自动保存来源日志快照。",
    inputSchema: {
      child_id: z.string().optional(),
      source_log_ids: z.array(z.string()).min(1),
      source_log_snapshots: z.array(z.unknown()).optional(),
      primary_dimension: z.enum(dimensions),
      secondary_dimensions: z.array(z.enum(dimensions)).optional(),
      title: z.string().min(1),
      evidence: z.string().min(1),
      interpretation: z.string().min(1),
      follow_up_observation: z.string().min(1),
      status: z.enum(insightStatuses).optional(),
      generated_by: z.string().optional(),
      model: z.string().nullable().optional(),
      generated_at: z.number().nullable().optional()
    }
  },
  async (input) => {
    await ensureAppReady();
    const result = await createInsight({
      ...input,
      child_id: await childIdOrActive(input.child_id),
      generated_by: input.generated_by ?? "local-mcp"
    });
    return jsonContent(result);
  }
);

server.registerTool(
  "list_insights",
  {
    title: "List insights",
    description: "读取养育洞察，支持 child_id/primary_dimension/status/source_log_id/q 筛选。",
    inputSchema: {
      child_id: z.string().optional(),
      primary_dimension: z.enum(dimensions).optional(),
      status: z.enum(insightStatuses).optional(),
      source_log_id: z.string().optional(),
      q: z.string().optional()
    }
  },
  async (input) => {
    await ensureAppReady();
    return jsonContent(await listInsights(compactStringParams(input)));
  }
);

server.registerTool(
  "delete_insight",
  {
    title: "Delete insight",
    description: "软删除一条养育洞察。不会物理删除数据。",
    inputSchema: {
      id: z.string().min(1)
    }
  },
  async (input) => {
    await ensureAppReady();
    await deleteInsight(input.id);
    return jsonContent({ ok: true, id: input.id });
  }
);

server.registerTool(
  "create_pbl_opportunity",
  {
    title: "Create PBL opportunity",
    description: "写入一个微项目机会。会基于 source_insight_ids 自动保存来源洞察快照。",
    inputSchema: {
      child_id: z.string().optional(),
      source_insight_ids: z.array(z.string()).min(1),
      source_insight_snapshots: z.array(z.unknown()).optional(),
      title: z.string().min(1),
      why_now: z.string().min(1),
      suggested_next_step: z.string().min(1),
      materials: z.array(z.unknown()).optional(),
      risk_or_caution: z.string().min(1),
      status: z.enum(pblStatuses).optional(),
      generated_by: z.string().optional(),
      model: z.string().nullable().optional(),
      generated_at: z.number().nullable().optional()
    }
  },
  async (input) => {
    await ensureAppReady();
    const result = await createPblOpportunity({
      ...input,
      child_id: await childIdOrActive(input.child_id),
      generated_by: input.generated_by ?? "local-mcp"
    });
    return jsonContent(result);
  }
);

server.registerTool(
  "upsert_pbl_opportunity_by_source_signature",
  {
    title: "Upsert PBL opportunity by source signature",
    description:
      "按 child_id、source_insight_ids 和 title 幂等写入微项目机会。相同来源洞察和标题已存在时返回 existing。",
    inputSchema: {
      child_id: z.string().optional(),
      source_insight_ids: z.array(z.string()).min(1),
      source_insight_snapshots: z.array(z.unknown()).optional(),
      title: z.string().min(1),
      why_now: z.string().min(1),
      suggested_next_step: z.string().min(1),
      materials: z.array(z.unknown()).optional(),
      risk_or_caution: z.string().min(1),
      status: z.enum(pblStatuses).optional(),
      generated_by: z.string().optional(),
      model: z.string().nullable().optional(),
      generated_at: z.number().nullable().optional()
    }
  },
  async (input) => {
    await ensureAppReady();
    const result = await upsertPblOpportunityBySourceSignature({
      ...input,
      child_id: await childIdOrActive(input.child_id),
      generated_by: input.generated_by ?? "local-mcp"
    });
    return jsonContent(result);
  }
);

server.registerTool(
  "list_pbl_opportunities",
  {
    title: "List PBL opportunities",
    description: "读取微项目机会，支持 child_id/status/source_insight_id/q 筛选。",
    inputSchema: {
      child_id: z.string().optional(),
      status: z.enum(pblStatuses).optional(),
      source_insight_id: z.string().optional(),
      q: z.string().optional()
    }
  },
  async (input) => {
    await ensureAppReady();
    return jsonContent(await listPblOpportunities(compactStringParams(input)));
  }
);

server.registerTool(
  "create_pbl_project",
  {
    title: "Create PBL project",
    description:
      "创建一个文件系统 PBL 项目实例。工具只校验和落盘，不调用 AI。plan_markdown 是计划正文主源头。",
    inputSchema: {
      child_id: z.string().optional(),
      title: z.string().min(1),
      status: z.enum(pblProjectStatuses).optional(),
      slug: z.string().optional(),
      tags: z.array(z.string()).optional(),
      linked_raw_log_ids: z.array(z.string()).optional(),
      linked_insight_ids: z.array(z.string()).optional(),
      assets: z.array(z.unknown()).optional(),
      plan_markdown: z.string().min(1),
      record_schema: pblRecordSchemaInput
    }
  },
  async (input) => {
    await ensureAppReady();
    return jsonContent(
      await createPblProject({
        ...input,
        child_id: await childIdOrActive(input.child_id),
        assets: input.assets as never
      })
    );
  }
);

server.registerTool(
  "list_pbl_projects",
  {
    title: "List PBL projects",
    description: "列出文件系统 PBL 项目实例。支持 child_id/status/q 轻量筛选。",
    inputSchema: {
      child_id: z.string().optional(),
      status: z.enum(pblProjectStatuses).optional(),
      q: z.string().optional()
    }
  },
  async (input) => {
    const projects = await listPblProjects();
    const q = input.q?.toLowerCase();
    return jsonContent(
      projects.filter((project) => {
        if (input.child_id && project.child_id !== input.child_id) return false;
        if (input.status && project.status !== input.status) return false;
        if (q && !`${project.title} ${project.id} ${project.tags.join(" ")}`.toLowerCase().includes(q)) return false;
        return true;
      })
    );
  }
);

server.registerTool(
  "get_pbl_project",
  {
    title: "Get PBL project",
    description: "读取一个 PBL 项目，可按 include 参数控制是否展开计划、记录、raw logs 和 insights。",
    inputSchema: {
      project_id: z.string().min(1),
      include_plan: z.boolean().optional(),
      include_records: z.enum(["none", "recent", "all"]).optional(),
      include_raw_logs: z.boolean().optional(),
      include_insights: z.boolean().optional()
    }
  },
  async (input) => {
    await ensureAppReady();
    const result = await getPblProject(input.project_id, input);
    if (!result) throw new Error(`PBL project not found: ${input.project_id}`);
    return jsonContent(result);
  }
);

server.registerTool(
  "append_pbl_record",
  {
    title: "Append PBL record",
    description: "按项目记录表提交一次 PBL 记录，追加 records.jsonl，并同步创建 raw_log。",
    inputSchema: {
      project_id: z.string().min(1),
      answers: z.record(z.string(), z.unknown()),
      submitted_at: z.string().optional(),
      session_label: z.string().nullable().optional(),
      created_by: z.string().optional()
    }
  },
  async (input) => {
    await ensureAppReady();
    const { project_id, ...recordInput } = input;
    return jsonContent(await appendPblRecord(project_id, recordInput));
  }
);

server.registerTool(
  "link_pbl_insight",
  {
    title: "Link PBL insight",
    description: "显式把已有 insight 关联到 PBL 项目。不会自动推断洞察关联。",
    inputSchema: {
      project_id: z.string().min(1),
      insight_id: z.string().min(1)
    }
  },
  async (input) => {
    await ensureAppReady();
    return jsonContent(await linkPblInsight(input.project_id, input.insight_id));
  }
);

server.registerTool(
  "update_pbl_project_status",
  {
    title: "Update PBL project status",
    description: "显式修改 PBL 项目状态。状态不会从记录提交自动推断。",
    inputSchema: {
      project_id: z.string().min(1),
      status: z.enum(pblProjectStatuses)
    }
  },
  async (input) => {
    return jsonContent(await updatePblProjectStatus(input.project_id, input.status));
  }
);

server.registerTool(
  "delete_pbl_opportunity",
  {
    title: "Delete PBL opportunity",
    description: "软删除一个微项目机会。不会物理删除数据。",
    inputSchema: {
      id: z.string().min(1)
    }
  },
  async (input) => {
    await ensureAppReady();
    await deletePblOpportunity(input.id);
    return jsonContent({ ok: true, id: input.id });
  }
);

server.registerTool(
  "list_tech_tree_nodes",
  {
    title: "List tech-tree nodes",
    description: "搜索儿童发展科技树节点，q 会匹配 label/english/check_text/cluster。",
    inputSchema: {
      q: z.string().optional(),
      dimension: z.string().optional(),
      cluster: z.string().optional(),
      limit: z.number().int().positive().max(1000).optional()
    }
  },
  async (input) => {
    return jsonContent(listTechTreeNodes(input));
  }
);

server.registerTool(
  "get_tech_tree_node",
  {
    title: "Get tech-tree node",
    description: "读取单个科技树节点，并按 predecessors/successors 返回一跳前驱和后继。",
    inputSchema: {
      node_id: z.string().min(1)
    }
  },
  async (input) => {
    const result = getTechTreeNodeWithNeighbors(input.node_id);
    if (!result) throw new Error(`Tech-tree node not found: ${input.node_id}`);
    return jsonContent(result);
  }
);

server.registerTool(
  "get_child_development_map",
  {
    title: "Get child development map",
    description: "读取孩子发展图谱，返回完整节点、边、状态分组、直接 flags 和关联洞察。",
    inputSchema: {
      child_id: z.string().optional()
    }
  },
  async (input) => {
    await ensureAppReady();
    return jsonContent(await getChildDevelopmentMap(input.child_id));
  }
);

server.registerTool(
  "set_insight_tech_tree_nodes",
  {
    title: "Set insight tech-tree nodes",
    description: "按洞察整体替换关联的科技树节点。node_ids 可为空数组，用于清空该洞察关联。",
    inputSchema: {
      insight_id: z.string().min(1),
      node_ids: z.array(z.string())
    }
  },
  async (input) => {
    await ensureAppReady();
    return jsonContent(await setInsightTechTreeNodes(input.insight_id, input.node_ids));
  }
);

server.registerTool(
  "upsert_child_tech_tree_flags",
  {
    title: "Upsert child tech-tree flags",
    description: "增量写入孩子发展图谱直接 flags。单次请求里重复 node_id 会报错。",
    inputSchema: {
      child_id: z.string().optional(),
      flags: z.array(
        z.object({
          node_id: z.string().min(1),
          type: z.enum(childTechTreeFlagTypes)
        })
      )
    }
  },
  async (input) => {
    await ensureAppReady();
    return jsonContent(await upsertChildTechTreeFlags(await childIdOrActive(input.child_id), input.flags));
  }
);

server.registerTool(
  "delete_child_tech_tree_flags",
  {
    title: "Delete child tech-tree flags",
    description: "按 node_ids 精确删除孩子发展图谱直接 flags。",
    inputSchema: {
      child_id: z.string().optional(),
      node_ids: z.array(z.string())
    }
  },
  async (input) => {
    await ensureAppReady();
    return jsonContent(await deleteChildTechTreeFlags(await childIdOrActive(input.child_id), input.node_ids));
  }
);

server.registerTool(
  "replace_child_tech_tree_flags_by_type",
  {
    title: "Replace child tech-tree flags by type",
    description: "只刷新某一种 flag type；不会覆盖已是其它 type 的 child/node flag。node_ids 可为空数组。",
    inputSchema: {
      child_id: z.string().optional(),
      type: z.enum(childTechTreeFlagTypes),
      node_ids: z.array(z.string())
    }
  },
  async (input) => {
    await ensureAppReady();
    return jsonContent(
      await replaceChildTechTreeFlagsByType(await childIdOrActive(input.child_id), input.type, input.node_ids)
    );
  }
);

async function main() {
  await ensureAppReady();
  await server.connect(new StdioServerTransport());
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
