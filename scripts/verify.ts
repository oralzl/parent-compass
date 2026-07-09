import fs from "node:fs/promises";
import { loadLocalEnv } from "../lib/env";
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
  getDb,
  getChildDevelopmentMap,
  getRawLog,
  listInsights,
  listPblOpportunities,
  listRawLogs,
  migrate,
  replaceChildTechTreeFlagsByType,
  setInsightTechTreeNodes,
  updateRawLog,
  upsertChildTechTreeFlags,
  upsertPblOpportunityBySourceSignature
} from "../lib/db";
import { isAuthorized } from "../lib/auth";
import { ensureAppReady } from "../lib/app-ready";
import { sql } from "drizzle-orm";
import { listTechTreeNodes } from "../lib/tech-tree";
import {
  appendPblRecord,
  createPblProject,
  getPblProject,
  linkPblInsight,
  listPblProjects,
  updatePblProjectStatus
} from "../lib/pbl-projects";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function assertRejects(fn: () => Promise<unknown>, messageIncludes: string, message: string) {
  try {
    await fn();
  } catch (error) {
    const actual = error instanceof Error ? error.message : String(error);
    assert(actual.includes(messageIncludes), `${message}: ${actual}`);
    return;
  }
  throw new Error(message);
}

async function main() {
  loadLocalEnv();
  const originalToken = process.env.LOCAL_AUTH_TOKEN;
  delete process.env.LOCAL_AUTH_TOKEN;
  await migrate();
  await cleanupVerifyData();

  assert(isAuthorized(new Headers()), "missing token should be accepted when LOCAL_AUTH_TOKEN is unset");
  process.env.LOCAL_AUTH_TOKEN = "verify-token";
  assert(isAuthorized(new Headers({ authorization: `Bearer ${process.env.LOCAL_AUTH_TOKEN}` })), "valid token rejected");
  assert(!isAuthorized(new Headers({ authorization: "Bearer wrong" })), "invalid token accepted");
  if (originalToken) {
    process.env.LOCAL_AUTH_TOKEN = originalToken;
  } else {
    delete process.env.LOCAL_AUTH_TOKEN;
  }

  await ensureAppReady();
  assert(await getActiveChild(), "ensureAppReady did not create or activate a default child");

  const child = await createChild({
    name_or_nickname: `验证孩子 ${Date.now()}`,
    is_active: false,
    notes: "verify"
  });

  const raw = await createRawLog({
    child_id: child.id,
    content: "verify: 孩子把小石头按大小排成一列，然后重新按颜色分组。",
    source: "manual_web",
    scene: "户外",
    participants: ["孩子", "爸爸"],
    metadata: { verify: true }
  });
  const listed = await listRawLogs({ q: "verify:" });
  assert(listed.some((item) => item.id === raw.id), "raw log not listed");

  const updated = await updateRawLog(raw.id, { content: "verify: 编辑后的 raw log" });
  assert(updated?.content.includes("编辑后"), "raw log not updated");

  const otherChild = await createChild({
    name_or_nickname: `另一个验证孩子 ${Date.now()}`,
    is_active: false,
    notes: "verify"
  });
  const otherRaw = await createRawLog({
    child_id: otherChild.id,
    content: "verify: 另一个孩子的 raw log 不能被串用。",
    source: "manual_web",
    metadata: { verify: true }
  });

  await assertRejects(
    () =>
      createInsight({
        child_id: child.id,
        source_log_ids: ["missing-raw-log-id"],
        primary_dimension: "cognition_exploration",
        title: "缺失来源",
        evidence: "缺失来源不应创建洞察。",
        interpretation: "缺失来源不应创建洞察。",
        follow_up_observation: "缺失来源不应创建洞察。",
        generated_by: "verify-script"
      }),
    "RawLog source not found",
    "missing raw log source accepted"
  );

  await assertRejects(
    () =>
      createInsight({
        child_id: child.id,
        source_log_ids: [otherRaw.id],
        primary_dimension: "cognition_exploration",
        title: "跨孩子来源",
        evidence: "跨孩子来源不应创建洞察。",
        interpretation: "跨孩子来源不应创建洞察。",
        follow_up_observation: "跨孩子来源不应创建洞察。",
        generated_by: "verify-script"
      }),
    "does not belong to child",
    "cross-child raw log source accepted"
  );

  const insight = await createInsight({
    child_id: child.id,
    source_log_ids: [raw.id],
    primary_dimension: "cognition_exploration",
    title: "分类策略正在变化",
    evidence: "先按大小排，再按颜色分。",
    interpretation: "孩子在尝试不同分类标准。",
    follow_up_observation: "观察她是否会主动解释分类规则。",
    generated_by: "verify-script",
    model: "verify"
  });
  assert(insight.source_log_snapshots.length === 1, "insight snapshot missing");

  const techTreeNodes = listTechTreeNodes({ limit: 6 });
  assert(techTreeNodes.length >= 4, "tech-tree nodes unavailable for development map verification");
  const [baselineNode, proximalNode, evidenceNode, recurringNode, protectedNode, ignoredNode] = techTreeNodes;

  await upsertChildTechTreeFlags(child.id, [
    { node_id: baselineNode.id, type: "baseline" },
    { node_id: protectedNode.id, type: "observed" }
  ]);
  await assertRejects(
    () =>
      upsertChildTechTreeFlags(child.id, [
        { node_id: proximalNode.id, type: "proximal" },
        { node_id: proximalNode.id, type: "baseline" }
      ]),
    "duplicate ids",
    "duplicate child flag node ids accepted"
  );
  await assertRejects(
    () => upsertChildTechTreeFlags(child.id, [{ node_id: "missing-tech-tree-node", type: "baseline" }]),
    "Tech-tree node not found",
    "missing tech-tree node flag accepted"
  );
  await replaceChildTechTreeFlagsByType(child.id, "proximal", [proximalNode.id, protectedNode.id]);
  const flagsAfterReplace = await upsertChildTechTreeFlags(child.id, [{ node_id: evidenceNode.id, type: "observed" }]);
  const protectedFlag = flagsAfterReplace.find((flag) => flag.node_id === protectedNode.id);
  assert(protectedFlag?.type === "observed", "replace by type overwrote another flag type");

  await setInsightTechTreeNodes(insight.id, [evidenceNode.id, recurringNode.id]);
  const mapWithEvidence = await getChildDevelopmentMap(child.id);
  const mapEvidenceNode = mapWithEvidence.nodes.find((node) => node.id === evidenceNode.id);
  const mapRecurringNode = mapWithEvidence.nodes.find((node) => node.id === recurringNode.id);
  assert(mapEvidenceNode?.derived_status === "direct", "direct flag did not take priority over insight evidence");
  assert(mapRecurringNode?.derived_status === "evidenced", "single insight link did not derive evidenced status");
  assert(mapWithEvidence.groups.proximal.includes(proximalNode.id), "proximal node missing from development map group");

  const secondInsightForMap = await createInsight({
    child_id: child.id,
    source_log_ids: [raw.id],
    primary_dimension: "cognition_exploration",
    title: "第二条图谱验证洞察",
    evidence: "重复支持同一个发展节点。",
    interpretation: "多条洞察支持时应显示持续出现。",
    follow_up_observation: "继续观察重复出现的模式。",
    generated_by: "verify-script",
    model: "verify"
  });
  await setInsightTechTreeNodes(secondInsightForMap.id, [recurringNode.id]);
  const recurringMap = await getChildDevelopmentMap(child.id);
  assert(
    recurringMap.nodes.find((node) => node.id === recurringNode.id)?.derived_status === "recurring",
    "multiple insight links did not derive recurring status"
  );
  const rejectedInsightForMap = await createInsight({
    child_id: child.id,
    source_log_ids: [raw.id],
    primary_dimension: "cognition_exploration",
    title: "被拒绝的图谱验证洞察",
    evidence: "被拒绝的洞察不应点亮发展图谱。",
    interpretation: "发展图谱聚合应忽略 rejected insight。",
    follow_up_observation: "不应进入图谱。",
    status: "rejected",
    generated_by: "verify-script",
    model: "verify"
  });
  await setInsightTechTreeNodes(rejectedInsightForMap.id, [ignoredNode.id]);
  const rejectedIgnoredMap = await getChildDevelopmentMap(child.id);
  assert(
    rejectedIgnoredMap.nodes.find((node) => node.id === ignoredNode.id)?.derived_status === "unmapped",
    "rejected insight link should not contribute to development map"
  );
  await setInsightTechTreeNodes(rejectedInsightForMap.id, []);
  await deleteInsight(rejectedInsightForMap.id);
  await setInsightTechTreeNodes(insight.id, []);
  const clearedLinksMap = await getChildDevelopmentMap(child.id);
  assert(
    clearedLinksMap.nodes.find((node) => node.id === evidenceNode.id)?.insight_links.length === 0,
    "empty insight node replacement did not clear links"
  );
  await deleteChildTechTreeFlags(child.id, [baselineNode.id, evidenceNode.id, protectedNode.id, proximalNode.id]);
  await setInsightTechTreeNodes(secondInsightForMap.id, []);
  await deleteInsight(secondInsightForMap.id);

  const otherInsight = await createInsight({
    child_id: otherChild.id,
    source_log_ids: [otherRaw.id],
    primary_dimension: "cognition_exploration",
    title: "另一个孩子的洞察",
    evidence: "另一个孩子的来源。",
    interpretation: "另一个孩子的洞察不能串到当前孩子。",
    follow_up_observation: "继续观察另一个孩子。",
    generated_by: "verify-script",
    model: "verify"
  });

  await assertRejects(
    () =>
      createPblOpportunity({
        child_id: child.id,
        source_insight_ids: ["missing-insight-id"],
        title: "缺失洞察来源",
        why_now: "缺失洞察来源不应创建机会。",
        suggested_next_step: "缺失洞察来源不应创建机会。",
        risk_or_caution: "缺失洞察来源不应创建机会。",
        generated_by: "verify-script"
      }),
    "Insight source not found",
    "missing insight source accepted"
  );

  await assertRejects(
    () =>
      createPblOpportunity({
        child_id: child.id,
        source_insight_ids: [otherInsight.id],
        title: "跨孩子洞察来源",
        why_now: "跨孩子洞察来源不应创建机会。",
        suggested_next_step: "跨孩子洞察来源不应创建机会。",
        risk_or_caution: "跨孩子洞察来源不应创建机会。",
        generated_by: "verify-script"
      }),
    "does not belong to child",
    "cross-child insight source accepted"
  );

  const pbl = await createPblOpportunity({
    child_id: child.id,
    source_insight_ids: [insight.id],
    title: "小小分类博物馆",
    why_now: "孩子正在探索多种分类标准。",
    suggested_next_step: "提供安全自然物，让孩子建立自己的分类展台。",
    materials: ["叶子", "石头", "盒子"],
    risk_or_caution: "避免小物入口。",
    generated_by: "verify-script",
    model: "verify"
  });
  assert(pbl.source_insight_snapshots.length === 1, "pbl snapshot missing");

  const firstUpsert = await upsertPblOpportunityBySourceSignature({
    child_id: child.id,
    source_insight_ids: [insight.id],
    title: "小小分类博物馆 - 幂等",
    why_now: "孩子正在探索多种分类标准。",
    suggested_next_step: "提供安全自然物，让孩子建立自己的分类展台。",
    materials: ["叶子", "石头", "盒子"],
    risk_or_caution: "避免小物入口。",
    generated_by: "verify-script",
    model: "verify"
  });
  assert(firstUpsert.action === "created", "pbl idempotent upsert did not create first item");

  const secondUpsert = await upsertPblOpportunityBySourceSignature({
    child_id: child.id,
    source_insight_ids: [insight.id],
    title: "小小分类博物馆 - 幂等",
    why_now: "同一来源和标题不应重复创建。",
    suggested_next_step: "同一来源和标题不应重复创建。",
    risk_or_caution: "同一来源和标题不应重复创建。",
    generated_by: "verify-script",
    model: "verify"
  });
  assert(secondUpsert.action === "existing", "pbl idempotent upsert did not return existing item");
  assert(secondUpsert.item.id === firstUpsert.item.id, "pbl idempotent upsert returned a different item");

  const insights = await listInsights({ source_log_id: raw.id });
  assert(insights.some((item) => item.id === insight.id), "source_log_id insight filter failed");
  const pblItems = await listPblOpportunities({ source_insight_id: insight.id });
  assert(pblItems.some((item) => item.id === pbl.id), "source_insight_id pbl filter failed");

  const project = await createPblProject(
    {
      title: "牙齿小侦探",
      child_id: child.id,
      status: "planned",
      slug: "verify-pbl-project",
      tags: ["verify", "刷牙"],
      linked_raw_log_ids: [raw.id],
      linked_insight_ids: [],
      plan_markdown: "# 牙齿小侦探\n\n## 驱动问题\n\n牙齿为什么需要照顾？",
      record_schema: {
        version: 1,
        title: "牙齿小侦探记录表",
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
    },
    { rootDir: ".scratch/verify-pbl-projects" }
  );
  assert(project.id === "verify-pbl-project", "pbl project slug not used as id");
  assert(project.linked_raw_log_ids.includes(raw.id), "initial linked raw log missing");

  const listedProjects = await listPblProjects({ rootDir: ".scratch/verify-pbl-projects" });
  assert(listedProjects.some((item) => item.id === project.id), "pbl project not listed");

  await assertRejects(
    () =>
      appendPblRecord(
        project.id,
        {
          answers: {
            engagement: 4
          },
          created_by: "verify-script"
        },
        { rootDir: ".scratch/verify-pbl-projects" }
      ),
    "child_question is required",
    "invalid pbl record accepted"
  );

  const firstRecord = await appendPblRecord(
    project.id,
    {
      answers: {
        child_question: "牙齿为什么会黄？",
        engagement: 4
      },
      session_label: "第 1 次活动",
      created_by: "verify-script"
    },
    { rootDir: ".scratch/verify-pbl-projects" }
  );
  assert(firstRecord.record.submission_index === 1, "first pbl record submission index incorrect");
  assert(firstRecord.raw_log.content.includes("[PBL: 牙齿小侦探]"), "pbl raw log content missing project title");
  assert(firstRecord.raw_log.metadata.source_system === "pbl_project", "pbl raw log metadata source_system missing");
  assert(firstRecord.raw_log.metadata.record_id === firstRecord.record.record_id, "pbl raw log metadata record id mismatch");

  const secondRecord = await appendPblRecord(
    project.id,
    {
      answers: {
        child_question: "今天不想刷牙",
        engagement: 2
      },
      session_label: "第 2 次活动",
      created_by: "verify-script"
    },
    { rootDir: ".scratch/verify-pbl-projects" }
  );
  assert(secondRecord.record.submission_index === 2, "second pbl record submission index incorrect");

  const activeProject = await updatePblProjectStatus(project.id, "active", { rootDir: ".scratch/verify-pbl-projects" });
  assert(activeProject.status === "active", "pbl project status not updated");

  const linkedProject = await linkPblInsight(project.id, insight.id, { rootDir: ".scratch/verify-pbl-projects" });
  assert(linkedProject.linked_insight_ids.includes(insight.id), "pbl project insight not linked");
  const linkedAgain = await linkPblInsight(project.id, insight.id, { rootDir: ".scratch/verify-pbl-projects" });
  assert(linkedAgain.linked_insight_ids.filter((id) => id === insight.id).length === 1, "pbl insight link duplicated");

  const fullProject = await getPblProject(project.id, {
    rootDir: ".scratch/verify-pbl-projects",
    include_plan: true,
    include_records: "all",
    include_raw_logs: true,
    include_insights: true
  });
  assert(fullProject?.plan_markdown?.includes("驱动问题"), "pbl project plan not returned");
  assert(fullProject?.records?.length === 2, "pbl project records not returned");
  assert(fullProject?.linked_raw_logs?.some((item) => item?.id === firstRecord.raw_log.id), "pbl linked raw log not loaded");
  assert(fullProject?.linked_insights?.some((item) => item?.id === insight.id), "pbl linked insight not loaded");

  await deleteRawLog(raw.id);
  assert(!(await getRawLog(raw.id)), "raw log soft delete failed");
  await deletePblOpportunity(pbl.id);
  await deleteInsight(insight.id);
  await deleteChild(child.id);
  await cleanupVerifyData();

  console.log("Verification passed.");
}

async function cleanupVerifyData() {
  await fs.rm(".scratch/verify-pbl-projects", { recursive: true, force: true });
  const db = getDb();
  const timestamp = Date.now();
  await db.run(sql`DELETE FROM insight_tech_tree_node_links WHERE insight_id IN (SELECT id FROM insights WHERE generated_by = 'verify-script')`);
  await db.run(sql`DELETE FROM child_tech_tree_node_flags WHERE child_id IN (SELECT id FROM children WHERE notes = 'verify')`);
  await db.run(sql`UPDATE pbl_opportunities SET deleted_at = ${timestamp}, updated_at = ${timestamp} WHERE generated_by = 'verify-script'`);
  await db.run(sql`UPDATE insights SET deleted_at = ${timestamp}, updated_at = ${timestamp} WHERE generated_by = 'verify-script'`);
  await db.run(sql`UPDATE raw_logs SET deleted_at = ${timestamp}, updated_at = ${timestamp} WHERE metadata LIKE '%"verify":true%' OR metadata LIKE '%"project_id":"verify-pbl-project"%' OR content LIKE 'verify:%'`);
  await db.run(sql`UPDATE children SET deleted_at = ${timestamp}, updated_at = ${timestamp}, is_active = 0 WHERE notes = 'verify'`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
