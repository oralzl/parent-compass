import fs from "node:fs/promises";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";

function firstText(result: unknown) {
  const parsed = CallToolResultSchema.parse(result);
  const block = parsed.content.find((item) => item.type === "text");
  if (!block || block.type !== "text") throw new Error("Tool did not return text content.");
  return block.text;
}

function parseToolJson<T>(result: unknown): T {
  return JSON.parse(firstText(result)) as T;
}

type Child = {
  id: string;
  name_or_nickname: string;
  is_active: boolean;
};

type RawLog = {
  id: string;
  child_id: string;
  content: string;
  occurred_at?: number | null;
  source: string;
  scene?: string | null;
  metadata?: Record<string, unknown>;
};

type RawLogList = {
  items: RawLog[];
  total: number;
};

type UpsertResult = {
  action: "created" | "existing";
  item: RawLog;
};

type PblUpsertResult = {
  action: "created" | "existing";
  item: PblOpportunity;
};

type Insight = {
  id: string;
  child_id: string;
  source_log_ids: string[];
  source_log_snapshots: unknown[];
  primary_dimension: string;
  title: string;
  generated_by: string;
  current_source_logs?: unknown[];
};

type PblOpportunity = {
  id: string;
  child_id: string;
  source_insight_ids: string[];
  source_insight_snapshots: unknown[];
  title: string;
  generated_by: string;
  current_source_insights?: unknown[];
};

type PblProject = {
  id: string;
  title: string;
  status: "planned" | "active" | "completed";
  child_id: string;
  linked_raw_log_ids: string[];
  linked_insight_ids: string[];
};

type PblProjectDetail = {
  project: PblProject;
  plan_markdown?: string;
  records?: Array<{
    record_id: string;
    raw_log_id: string;
    submission_index: number;
  }>;
  linked_insights?: Array<Insight | null>;
};

type PblRecordAppendResult = {
  project: PblProject;
  record: {
    record_id: string;
    raw_log_id: string;
    submission_index: number;
  };
  raw_log: RawLog;
};

type TechTreeNode = {
  id: string;
  label: string;
};

type ChildDevelopmentMap = {
  child: Child;
  groups: Record<string, string[]>;
  nodes: Array<{
    id: string;
    derived_status: string;
    flag_type?: string | null;
    insight_links: unknown[];
  }>;
};

type InspectDatabase = {
  active_child: Child | null;
  counts: {
    children: number;
    raw_logs: number;
    insights: number;
    pbl_opportunities: number;
  };
  duplicate_import_markers: string[];
};

async function main() {
  process.env.PBL_PROJECTS_DIR = ".scratch/mcp-smoke-pbl-projects";
  await fs.rm(".scratch/mcp-smoke-pbl-projects", { recursive: true, force: true });

  const transport = new StdioClientTransport({
    command: "npx",
    args: ["tsx", "scripts/mcp-server.ts"],
    cwd: process.cwd(),
    env: {
      PBL_PROJECTS_DIR: ".scratch/mcp-smoke-pbl-projects"
    },
    stderr: "pipe"
  });

  const client = new Client({
    name: "parenting-compass-mcp-smoke-test",
    version: "0.1.0"
  });

  await client.connect(transport);

  let originalActiveChild: Child | null = null;
  let smokeChild: Child | null = null;
  let smokeRawLog: RawLog | null = null;
  let smokeInsight: Insight | null = null;
  let smokePblOpportunity: PblOpportunity | null = null;
  let smokePblProject: PblProject | null = null;
  const cleanupRawLogIds: string[] = [];
  const cleanupPblOpportunityIds: string[] = [];
  const cleanupFlagNodeIds: string[] = [];

  try {
    const tools = await client.listTools();
    const toolNames = tools.tools.map((tool) => tool.name);
    for (const expected of [
      "get_active_child",
      "create_child",
      "update_child",
      "set_active_child",
      "delete_child",
      "create_raw_log",
      "upsert_raw_log_by_marker",
      "import_agentmemory_snapshot",
      "inspect_database",
      "delete_raw_log",
      "list_raw_logs",
      "create_insight",
      "list_insights",
      "delete_insight",
      "create_pbl_opportunity",
      "upsert_pbl_opportunity_by_source_signature",
      "list_pbl_opportunities",
      "delete_pbl_opportunity",
      "create_pbl_project",
      "list_pbl_projects",
      "get_pbl_project",
      "append_pbl_record",
      "link_pbl_insight",
      "update_pbl_project_status",
      "list_tech_tree_nodes",
      "get_tech_tree_node",
      "get_child_development_map",
      "set_insight_tech_tree_nodes",
      "upsert_child_tech_tree_flags",
      "delete_child_tech_tree_flags",
      "replace_child_tech_tree_flags_by_type"
    ]) {
      if (!toolNames.includes(expected)) throw new Error(`Missing MCP tool: ${expected}`);
    }

    originalActiveChild = parseToolJson<Child | null>(
      await client.callTool({ name: "get_active_child", arguments: {} })
    );
    if (!originalActiveChild?.id) throw new Error("MCP get_active_child returned no active child.");

    const marker = `mcp-smoke:${Date.now()}`;
    smokeChild = parseToolJson<Child>(
      await client.callTool({
        name: "create_child",
        arguments: {
          name_or_nickname: `MCP Smoke ${marker}`,
          notes: "mcp-smoke",
          is_active: false
        }
      })
    );
    if (!smokeChild.id || smokeChild.is_active) {
      throw new Error("MCP create_child did not create an inactive smoke child.");
    }

    const updatedSmokeChild = parseToolJson<Child>(
      await client.callTool({
        name: "update_child",
        arguments: {
          id: smokeChild.id,
          name_or_nickname: `MCP Smoke Updated ${marker}`
        }
      })
    );
    if (!updatedSmokeChild.name_or_nickname.includes("Updated")) {
      throw new Error("MCP update_child did not update the smoke child.");
    }

    const activeSmokeChild = parseToolJson<Child>(
      await client.callTool({
        name: "set_active_child",
        arguments: {
          id: smokeChild.id
        }
      })
    );
    if (!activeSmokeChild.is_active) throw new Error("MCP set_active_child did not activate the smoke child.");

    smokeRawLog = parseToolJson<RawLog>(
      await client.callTool({
        name: "create_raw_log",
        arguments: {
          content: `${marker} 本地 MCP 写入测试日志。`,
          occurred_at: "2026-03-26T12:00:00+08:00",
          source: "import",
          scene: "MCP 测试",
          participants: ["local-mcp-smoke-test"],
          metadata: {
            test: true,
            source_tool: "local-mcp",
            marker
          }
        }
      })
    );
    if (!smokeRawLog.id || !smokeRawLog.content.includes(marker)) {
      throw new Error("MCP create_raw_log did not return the created log.");
    }
    cleanupRawLogIds.push(smokeRawLog.id);
    if (smokeRawLog.child_id !== smokeChild.id) {
      throw new Error("MCP create_raw_log did not use the active smoke child by default.");
    }
    if (smokeRawLog.occurred_at !== Date.parse("2026-03-26T12:00:00+08:00")) {
      throw new Error("MCP create_raw_log did not accept ISO occurred_at.");
    }

    const listed = parseToolJson<RawLogList>(
      await client.callTool({
        name: "list_raw_logs",
        arguments: {
          q: marker,
          limit: 1
        }
      })
    );
    if (listed.total < 1 || listed.items.length !== 1 || !listed.items.some((log) => log.id === smokeRawLog?.id)) {
      throw new Error("MCP list_raw_logs did not find the created log.");
    }

    const upsertMarker = `mcp-smoke-import:${marker}`;
    const firstUpsert = parseToolJson<UpsertResult>(
      await client.callTool({
        name: "upsert_raw_log_by_marker",
        arguments: {
          import_marker: upsertMarker,
          content: `${marker} 幂等写入测试。`,
          source: "import",
          scene: "MCP 幂等测试",
          metadata: {
            source_system: "mcp-smoke-test"
          }
        }
      })
    );
    cleanupRawLogIds.push(firstUpsert.item.id);
    if (firstUpsert.action !== "created" || firstUpsert.item.metadata?.import_marker !== upsertMarker) {
      throw new Error("MCP upsert_raw_log_by_marker did not create the marker log.");
    }

    const secondUpsert = parseToolJson<UpsertResult>(
      await client.callTool({
        name: "upsert_raw_log_by_marker",
        arguments: {
          import_marker: upsertMarker,
          content: `${marker} 幂等写入测试不应重复。`,
          source: "import",
          scene: "MCP 幂等测试"
        }
      })
    );
    if (secondUpsert.action !== "existing" || secondUpsert.item.id !== firstUpsert.item.id) {
      throw new Error("MCP upsert_raw_log_by_marker did not return the existing marker log.");
    }

    const markerListed = parseToolJson<RawLogList>(
      await client.callTool({
        name: "list_raw_logs",
        arguments: {
          import_marker: upsertMarker,
          source_system: "mcp-smoke-test"
        }
      })
    );
    if (markerListed.total !== 1 || markerListed.items[0]?.id !== firstUpsert.item.id) {
      throw new Error("MCP list_raw_logs did not filter by metadata marker/source_system.");
    }

    const importedSnapshot = parseToolJson<UpsertResult>(
      await client.callTool({
        name: "import_agentmemory_snapshot",
        arguments: {
          source_memory_id: `mem-smoke-${marker}`,
          source_title: "MCP smoke agentmemory snapshot",
          content: `${marker} agentmemory snapshot import test.`,
          source_file: "/tmp/mcp-smoke.md",
          source_sha256: "smoke-sha",
          source_bytes: 12,
          import_batch: "mcp-smoke",
          scene: "MCP agentmemory 测试"
        }
      })
    );
    cleanupRawLogIds.push(importedSnapshot.item.id);
    if (importedSnapshot.action !== "created") {
      throw new Error("MCP import_agentmemory_snapshot did not create a snapshot log.");
    }

    smokeInsight = parseToolJson<Insight>(
      await client.callTool({
        name: "create_insight",
        arguments: {
          source_log_ids: [smokeRawLog.id],
          primary_dimension: "parent_environment_response",
          secondary_dimensions: ["learning_execution"],
          title: `${marker} MCP 洞察写入测试`,
          evidence: "测试日志可被 MCP 读取并作为洞察来源引用。",
          interpretation: "MCP 客户端可以从 raw log 证据链生成一条可追溯的 draft insight。",
          follow_up_observation: "确认 list_insights 能按 source_log_id 找回该洞察，并保留来源快照。",
          status: "draft",
          generated_by: "mcp-smoke-test",
          model: "local-smoke"
        }
      })
    );
    if (
      smokeInsight.child_id !== smokeChild.id ||
      !smokeInsight.source_log_ids.includes(smokeRawLog.id) ||
      smokeInsight.source_log_snapshots.length !== 1
    ) {
      throw new Error("MCP create_insight did not create a traceable insight from the raw log.");
    }

    const listedInsights = parseToolJson<Insight[]>(
      await client.callTool({
        name: "list_insights",
        arguments: {
          source_log_id: smokeRawLog.id,
          q: marker
        }
      })
    );
    const listedInsight = listedInsights.find((insight) => insight.id === smokeInsight?.id);
    if (!listedInsight?.current_source_logs?.length) {
      throw new Error("MCP list_insights did not return the generated insight with source log context.");
    }

    const techTreeNodes = parseToolJson<TechTreeNode[]>(
      await client.callTool({
        name: "list_tech_tree_nodes",
        arguments: {
          limit: 5
        }
      })
    );
    if (techTreeNodes.length < 3) throw new Error("MCP list_tech_tree_nodes did not return enough nodes.");

    const techTreeNode = parseToolJson<{ node: TechTreeNode; predecessors: unknown[]; successors: unknown[] }>(
      await client.callTool({
        name: "get_tech_tree_node",
        arguments: {
          node_id: techTreeNodes[0].id
        }
      })
    );
    if (techTreeNode.node.id !== techTreeNodes[0].id || !Array.isArray(techTreeNode.predecessors)) {
      throw new Error("MCP get_tech_tree_node did not return separated neighbors.");
    }

    const insightLinks = parseToolJson<Array<{ insight_id: string; node_id: string }>>(
      await client.callTool({
        name: "set_insight_tech_tree_nodes",
        arguments: {
          insight_id: smokeInsight.id,
          node_ids: [techTreeNodes[0].id, techTreeNodes[1].id]
        }
      })
    );
    if (insightLinks.length !== 2 || !insightLinks.some((link) => link.node_id === techTreeNodes[1].id)) {
      throw new Error("MCP set_insight_tech_tree_nodes did not replace insight links.");
    }

    await client.callTool({
      name: "upsert_child_tech_tree_flags",
      arguments: {
        child_id: smokeChild.id,
        flags: [{ node_id: techTreeNodes[0].id, type: "baseline" }]
      }
    });
    cleanupFlagNodeIds.push(techTreeNodes[0].id);

    await client.callTool({
      name: "replace_child_tech_tree_flags_by_type",
      arguments: {
        child_id: smokeChild.id,
        type: "proximal",
        node_ids: [techTreeNodes[0].id, techTreeNodes[1].id, techTreeNodes[2].id]
      }
    });
    cleanupFlagNodeIds.push(techTreeNodes[1].id, techTreeNodes[2].id);

    const developmentMap = parseToolJson<ChildDevelopmentMap>(
      await client.callTool({
        name: "get_child_development_map",
        arguments: {
          child_id: smokeChild.id
        }
      })
    );
    const baselineNode = developmentMap.nodes.find((node) => node.id === techTreeNodes[0].id);
    const proximalNode = developmentMap.nodes.find((node) => node.id === techTreeNodes[1].id);
    if (baselineNode?.flag_type !== "baseline" || baselineNode.derived_status !== "direct") {
      throw new Error("MCP child development map did not preserve baseline flag priority.");
    }
    if (proximalNode?.derived_status !== "proximal" || !developmentMap.groups.proximal.includes(techTreeNodes[1].id)) {
      throw new Error("MCP child development map did not include proximal flag group.");
    }

    const clearedInsightLinks = parseToolJson<unknown[]>(
      await client.callTool({
        name: "set_insight_tech_tree_nodes",
        arguments: {
          insight_id: smokeInsight.id,
          node_ids: []
        }
      })
    );
    if (clearedInsightLinks.length !== 0) {
      throw new Error("MCP set_insight_tech_tree_nodes did not clear links with an empty array.");
    }

    smokePblOpportunity = parseToolJson<PblOpportunity>(
      await client.callTool({
        name: "create_pbl_opportunity",
        arguments: {
          source_insight_ids: [smokeInsight.id],
          title: `${marker} MCP 微项目机会写入测试`,
          why_now: "洞察已经带有可追溯 raw log 来源，适合继续验证 PBL opportunity 证据链。",
          suggested_next_step: "用 list_pbl_opportunities 按 source_insight_id 找回该机会。",
          materials: ["MCP smoke test"],
          risk_or_caution: "这是自动化测试数据，测试结束后必须软删除。",
          status: "draft",
          generated_by: "mcp-smoke-test",
          model: "local-smoke"
        }
      })
    );
    if (
      smokePblOpportunity.child_id !== smokeChild.id ||
      !smokePblOpportunity.source_insight_ids.includes(smokeInsight.id) ||
      smokePblOpportunity.source_insight_snapshots.length !== 1
    ) {
      throw new Error("MCP create_pbl_opportunity did not create a traceable opportunity from the insight.");
    }
    cleanupPblOpportunityIds.push(smokePblOpportunity.id);

    const listedPblOpportunities = parseToolJson<PblOpportunity[]>(
      await client.callTool({
        name: "list_pbl_opportunities",
        arguments: {
          source_insight_id: smokeInsight.id,
          q: marker
        }
      })
    );
    const listedPblOpportunity = listedPblOpportunities.find((item) => item.id === smokePblOpportunity?.id);
    if (!listedPblOpportunity?.current_source_insights?.length) {
      throw new Error("MCP list_pbl_opportunities did not return the generated opportunity with insight context.");
    }

    const firstPblUpsert = parseToolJson<PblUpsertResult>(
      await client.callTool({
        name: "upsert_pbl_opportunity_by_source_signature",
        arguments: {
          source_insight_ids: [smokeInsight.id],
          title: `${marker} MCP 幂等微项目机会写入测试`,
          why_now: "同一来源洞察和标题第一次应创建微项目机会。",
          suggested_next_step: "再次调用同一来源洞察和标题应返回 existing。",
          materials: ["MCP smoke test"],
          risk_or_caution: "这是自动化测试数据，测试结束后必须软删除。",
          status: "draft",
          generated_by: "mcp-smoke-test",
          model: "local-smoke"
        }
      })
    );
    if (firstPblUpsert.action !== "created") {
      throw new Error("MCP upsert_pbl_opportunity_by_source_signature did not create the first opportunity.");
    }
    cleanupPblOpportunityIds.push(firstPblUpsert.item.id);

    const secondPblUpsert = parseToolJson<PblUpsertResult>(
      await client.callTool({
        name: "upsert_pbl_opportunity_by_source_signature",
        arguments: {
          source_insight_ids: [smokeInsight.id],
          title: `${marker} MCP 幂等微项目机会写入测试`,
          why_now: "同一来源洞察和标题不应重复创建。",
          suggested_next_step: "同一来源洞察和标题不应重复创建。",
          materials: ["MCP smoke test"],
          risk_or_caution: "同一来源洞察和标题不应重复创建。",
          status: "draft",
          generated_by: "mcp-smoke-test",
          model: "local-smoke"
        }
      })
    );
    if (secondPblUpsert.action !== "existing" || secondPblUpsert.item.id !== firstPblUpsert.item.id) {
      throw new Error("MCP upsert_pbl_opportunity_by_source_signature did not return the existing opportunity.");
    }

    smokePblProject = parseToolJson<PblProject>(
      await client.callTool({
        name: "create_pbl_project",
        arguments: {
          child_id: smokeChild.id,
          title: `${marker} MCP PBL 项目实例`,
          status: "planned",
          slug: "mcp-smoke-pbl-project",
          tags: ["mcp-smoke"],
          linked_raw_log_ids: [smokeRawLog.id],
          plan_markdown: `# ${marker} MCP PBL 项目实例\n\n## 驱动问题\n\nMCP 是否能创建 PBL 项目？`,
          record_schema: {
            version: 1,
            title: "MCP PBL 记录表",
            fields: [
              {
                id: "child_question",
                label: "孩子提出的问题",
                type: "text",
                required: true
              },
              {
                id: "engagement",
                label: "投入程度",
                type: "number",
                required: true,
                min: 1,
                max: 5
              }
            ]
          }
        }
      })
    );
    if (smokePblProject.id !== "mcp-smoke-pbl-project" || smokePblProject.status !== "planned") {
      throw new Error("MCP create_pbl_project did not create the expected project.");
    }

    const listedPblProjects = parseToolJson<PblProject[]>(
      await client.callTool({
        name: "list_pbl_projects",
        arguments: {
          q: "MCP PBL"
        }
      })
    );
    if (!listedPblProjects.some((project) => project.id === smokePblProject?.id)) {
      throw new Error("MCP list_pbl_projects did not find the created project.");
    }

    const appendedPblRecord = parseToolJson<PblRecordAppendResult>(
      await client.callTool({
        name: "append_pbl_record",
        arguments: {
          project_id: smokePblProject.id,
          session_label: "MCP 第 1 次记录",
          created_by: "mcp-smoke-test",
          answers: {
            child_question: "MCP 创建的项目记录会进 raw log 吗？",
            engagement: 5
          }
        }
      })
    );
    cleanupRawLogIds.push(appendedPblRecord.raw_log.id);
    if (
      appendedPblRecord.record.submission_index !== 1 ||
      appendedPblRecord.raw_log.metadata?.source_system !== "pbl_project" ||
      !appendedPblRecord.project.linked_raw_log_ids.includes(appendedPblRecord.raw_log.id)
    ) {
      throw new Error("MCP append_pbl_record did not append and link a raw log.");
    }

    const projectWithInsight = parseToolJson<PblProject>(
      await client.callTool({
        name: "link_pbl_insight",
        arguments: {
          project_id: smokePblProject.id,
          insight_id: smokeInsight.id
        }
      })
    );
    if (!projectWithInsight.linked_insight_ids.includes(smokeInsight.id)) {
      throw new Error("MCP link_pbl_insight did not link the smoke insight.");
    }

    const activePblProject = parseToolJson<PblProject>(
      await client.callTool({
        name: "update_pbl_project_status",
        arguments: {
          project_id: smokePblProject.id,
          status: "active"
        }
      })
    );
    if (activePblProject.status !== "active") {
      throw new Error("MCP update_pbl_project_status did not update status.");
    }

    const fullPblProject = parseToolJson<PblProjectDetail>(
      await client.callTool({
        name: "get_pbl_project",
        arguments: {
          project_id: smokePblProject.id,
          include_plan: true,
          include_records: "all",
          include_insights: true,
          include_raw_logs: true
        }
      })
    );
    if (
      !fullPblProject.plan_markdown?.includes("驱动问题") ||
      fullPblProject.records?.length !== 1 ||
      !fullPblProject.linked_insights?.some((item) => item?.id === smokeInsight?.id)
    ) {
      throw new Error("MCP get_pbl_project did not return expanded project context.");
    }

    const inspected = parseToolJson<InspectDatabase>(
      await client.callTool({
        name: "inspect_database",
        arguments: {}
      })
    );
    if (!inspected.active_child?.id || inspected.counts.raw_logs < 3) {
      throw new Error("MCP inspect_database did not return usable database status.");
    }

    console.log(
      JSON.stringify(
        {
          ok: true,
          restored_active_child: originalActiveChild.name_or_nickname,
          smoke_child_id: smokeChild.id,
          created_raw_log_id: smokeRawLog.id,
          created_insight_id: smokeInsight.id,
          created_pbl_opportunity_id: smokePblOpportunity.id,
          marker,
          tools: toolNames
        },
        null,
        2
      )
    );
  } finally {
    if (originalActiveChild?.id) {
      await client.callTool({
        name: "set_active_child",
        arguments: {
          id: originalActiveChild.id
        }
      });
    }
    for (const pblOpportunityId of cleanupPblOpportunityIds) {
      await client.callTool({
        name: "delete_pbl_opportunity",
        arguments: {
          id: pblOpportunityId
        }
      });
    }
    if (smokeInsight?.id) {
      await client.callTool({
        name: "set_insight_tech_tree_nodes",
        arguments: {
          insight_id: smokeInsight.id,
          node_ids: []
        }
      });
      await client.callTool({
        name: "delete_insight",
        arguments: {
          id: smokeInsight.id
        }
      });
    }
    for (const rawLogId of cleanupRawLogIds) {
      await client.callTool({
        name: "delete_raw_log",
        arguments: {
          id: rawLogId
        }
      });
    }
    if (smokeChild?.id) {
      if (cleanupFlagNodeIds.length) {
        await client.callTool({
          name: "delete_child_tech_tree_flags",
          arguments: {
            child_id: smokeChild.id,
            node_ids: [...new Set(cleanupFlagNodeIds)]
          }
        });
      }
      await client.callTool({
        name: "delete_child",
        arguments: {
          id: smokeChild.id
        }
      });
    }
    await client.close();
    await fs.rm(".scratch/mcp-smoke-pbl-projects", { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
