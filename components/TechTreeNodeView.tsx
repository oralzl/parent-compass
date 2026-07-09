"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type TechTreeNode = {
  id: string;
  label: string;
  english?: string | null;
  check_text: string;
  cluster: string;
  batch_id?: string | null;
  source_granularity?: string | null;
  in_degree: number;
  out_degree: number;
  forbidden?: string[];
};

type TechTreeEdge = {
  id: string;
  from_node_id: string;
  to_node_id: string;
  edge_type: string;
  strength: "weak" | "medium" | "strong" | string;
  strength_value?: number | null;
  rationale: string;
  batch_id?: string | null;
};

type TechTreeBatch = {
  id: string;
  title: string;
  created_at: number;
};

type TechTreeData = {
  source: string;
  view: string;
  generated_at: string;
  counts: { nodes: number; edges: number; clusters: number; batches: number };
  clusters: Record<string, number>;
  batches: TechTreeBatch[];
  nodes: TechTreeNode[];
  edges: TechTreeEdge[];
};

type SimNode = TechTreeNode & {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  radius: number;
  cardWidth: number;
  cardHeight: number;
  level: number;
  color: string;
  batchIndex: number;
};

type LayoutMode = "force" | "tree";

type TreeProjection = {
  levels: Map<string, number>;
  columns: string[][];
  clusterOrder: string[];
  laneTops: Map<string, number>;
  laneHeights: Map<string, number>;
  cells: Map<string, string[]>;
  columnCount: number;
  height: number;
};

const CLUSTER_LABELS: Record<string, string> = {
  basic_social_engagement_soothing: "基础互动/安抚",
  relationship_orientation_joint_attention: "关系定向/共同注意",
  distress_attention_helping: "他人困扰/帮助",
  adult_as_resource: "成人资源/求助",
  imitation_pretend_play: "模仿/假装游戏",
  peer_play: "同伴游戏",
  emotion_regulation_strategy: "情绪调节策略",
  social_referencing: "社会参照",
  language_attending_understanding: "语言注意/理解",
  language_expression_conversation: "表达/对话",
  symbolic_mapping_picture_action: "图像-动作符号",
  narrative_event_memory: "事件叙事",
  sound_rhythm_phonology: "声音/节奏",
  emergent_literacy_symbols: "早期读写符号",
  multilingual_mapping: "多语言映射",
  preverbal_attention: "前语言注意入口",
  preverbal_turn_taking: "前语言轮替",
  gesture_intent_request: "手势意图/请求",
  joint_attention_reference: "共同指向",
  word_object_mapping: "词物映射",
  first_words_approximation: "近似词",
  receptive_direction_action: "听懂说明/动作",
  functional_symbol_use: "功能性符号使用",
  book_joint_attention: "书页共同注意",
  picture_body_labeling: "图/身体指认",
  sound_gesture_rhythm: "声音-动作-节奏",
  early_combination_intent: "早期组合表达",
  language_attention_turntaking: "注意/轮替",
  gesture_joint_reference: "手势/共同指向",
  word_meaning_mapping_expression: "词义映射/表达",
  book_picture_symbol_use: "书页/图像/符号",
  sound_rhythm_expression: "声音/节奏表达",
  conversation_question_narrative: "对话/提问/叙事",
  english_international_use: "英语国际园场景",
  multimodal_symbol_expression: "多模态符号表达",
  exploration_active_sensing: "主动探索/感官操弄",
  cause_effect_prediction: "因果/预测",
  memory_routine_search: "记忆/流程/搜寻",
  problem_strategy_planning: "问题解决/计划",
  observation_comparison_classification: "观察/比较/分类",
  inquiry_evidence_representation: "提问/验证/证据表达",
  posture_balance_locomotion: "姿势/平衡/移动",
  body_planning_strength_safety: "身体计划/用力/安全",
  fine_motor_tool_use: "手部操作/工具",
  sensory_material_response: "感官/材料响应",
  body_signal_self_care_regulation: "身体信号/自理/恢复",
  rhythm_spatial_body_expression: "节奏/空间/身体表达",
  body_boundary_safety_scaffold: "身体边界/安全脚手架",
  sensory_body_signal_scaffold: "身体信号/降档脚手架",
  body_environment_affordance: "真实身体/材料环境",
  signal_observation_naming: "观察/命名信号",
  safety_boundary_trust: "安全/边界/可信通道",
  minimal_scaffold_autonomy: "最小支架/自主",
  difficulty_load_regulation: "难度/负荷调节",
  environment_affordance: "环境供给/真实任务",
  rules_repair_relationship: "规则/修复/关系",
  language_symbol_environment: "语言/符号环境",
  caregiver_coordination: "照护者协作",
  caregiver_resource_capacity: "成人资源/低成本回应",
  family_rhythm_transition: "家庭节律/转场",
  spontaneous_expression_agency: "自发表达/主动选择",
  pretend_role_story: "假装角色/情节",
  visual_material_making: "视觉材料/制作",
  sound_music_rhythm: "声音/音乐/节奏",
  movement_drama_expression: "身体/戏剧表达",
  meaning_sharing_collaboration: "意义说明/共同创作",
  initiative_choice_agency: "主动性/选择入口",
  attention_engagement: "投入/回到线索",
  routine_working_steps: "流程/工作步骤",
  persistence_flexibility: "坚持/换方法",
  help_scaffold_use: "求助/支架使用",
  rule_responsibility_organization: "规则/责任/整理",
  reflection_transfer: "反思/迁移"
};

const PALETTE = [
  "#8bd5ff",
  "#f6c177",
  "#a6e3a1",
  "#f38ba8",
  "#c4a7e7",
  "#94e2d5",
  "#fab387",
  "#b4befe"
];

const VIEW_LABELS: Record<string, string> = {
  all: "全图",
  body_senses: "身体与感知",
  language_symbols: "语言与符号",
  cognition_exploration: "认知与探索",
  creative_expression: "创造性表达",
  learning_execution: "学习执行",
  emotion_self__social_relationships: "情绪与社会关系",
  parent_environment_response: "父母/环境响应"
};

const EDGE_ALPHA: Record<string, number> = { weak: 0.22, medium: 0.40, strong: 0.68 };
const EDGE_WIDTH: Record<string, number> = { weak: 0.7, medium: 1.2, strong: 2.0 };
const TREE_TIER_LABELS = ["基础", "承接", "展开", "组合", "迁移", "边界", "系统", "前沿"];

function batchRank(id?: string | null) {
  if (!id) return 0;
  if (id === "layer1") return 0;
  if (id === "layer2") return 1;
  if (id === "sr1") return 2;
  const match = id.match(/batch(\d+)/i);
  if (match) return 2 + Number(match[1]);
  return 3;
}

function clusterLabel(cluster: string) {
  return CLUSTER_LABELS[cluster] ?? cluster.replaceAll("_", " ");
}

function makeTreeProjection(nodes: TechTreeNode[], edges: TechTreeEdge[]) {
  const nodeIds = new Set(nodes.map((node) => node.id));
  const outgoing = new Map<string, string[]>();
  const indegree = new Map<string, number>();
  const topoRank = new Map<string, number>();
  for (const node of nodes) {
    outgoing.set(node.id, []);
    indegree.set(node.id, 0);
    topoRank.set(node.id, 0);
  }
  for (const edge of edges) {
    if (!nodeIds.has(edge.from_node_id) || !nodeIds.has(edge.to_node_id)) continue;
    outgoing.get(edge.from_node_id)?.push(edge.to_node_id);
    indegree.set(edge.to_node_id, (indegree.get(edge.to_node_id) ?? 0) + 1);
  }

  const sortNodes = (ids: string[]) =>
    ids.sort((a, b) => {
      const na = nodes.find((node) => node.id === a);
      const nb = nodes.find((node) => node.id === b);
      return (
        (na?.cluster ?? "").localeCompare(nb?.cluster ?? "") ||
        batchRank(na?.batch_id) - batchRank(nb?.batch_id) ||
        a.localeCompare(b)
      );
    });

  const queue = sortNodes(nodes.filter((node) => (indegree.get(node.id) ?? 0) === 0).map((node) => node.id));
  const processed = new Set<string>();
  while (queue.length) {
    const id = queue.shift()!;
    if (processed.has(id)) continue;
    processed.add(id);
    for (const to of outgoing.get(id) ?? []) {
      topoRank.set(to, Math.max(topoRank.get(to) ?? 0, (topoRank.get(id) ?? 0) + 1));
      indegree.set(to, (indegree.get(to) ?? 0) - 1);
      if ((indegree.get(to) ?? 0) <= 0) {
        queue.push(to);
        sortNodes(queue);
      }
    }
  }

  const batchRanks = nodes.map((node) => batchRank(node.batch_id));
  const minBatch = Math.min(...batchRanks, 0);
  const maxBatch = Math.max(...batchRanks, 1);
  for (const node of nodes) {
    if (!processed.has(node.id)) {
      const fallback = Math.round(((batchRank(node.batch_id) - minBatch) / Math.max(1, maxBatch - minBatch)) * 6);
      topoRank.set(node.id, Math.max(topoRank.get(node.id) ?? 0, fallback));
    }
  }

  const rawRanks = Array.from(topoRank.values());
  const rawMin = Math.min(...rawRanks);
  const rawMax = Math.max(0, ...rawRanks);
  const targetColumns = Math.max(1, Math.min(nodes.length > 90 ? 10 : 8, rawMax - rawMin + 1));
  const levels = new Map<string, number>();
  const columns = Array.from({ length: targetColumns }, () => [] as string[]);
  for (const node of nodes) {
    const level = rawMax === rawMin ? 0 : Math.round((((topoRank.get(node.id) ?? 0) - rawMin) / (rawMax - rawMin)) * (targetColumns - 1));
    levels.set(node.id, level);
    columns[level]?.push(node.id);
  }
  for (const column of columns) sortNodes(column);
  const clusters = Array.from(new Set(nodes.map((node) => node.cluster))).sort((a, b) => {
    const minA = Math.min(...nodes.filter((node) => node.cluster === a).map((node) => levels.get(node.id) ?? 0));
    const minB = Math.min(...nodes.filter((node) => node.cluster === b).map((node) => levels.get(node.id) ?? 0));
    return minA - minB || clusterLabel(a).localeCompare(clusterLabel(b), "zh-Hans-CN");
  });
  const cells = new Map<string, string[]>();
  for (const node of nodes) {
    const key = `${node.cluster}::${levels.get(node.id) ?? 0}`;
    cells.set(key, [...(cells.get(key) ?? []), node.id]);
  }
  for (const ids of cells.values()) sortNodes(ids);

  const laneTops = new Map<string, number>();
  const laneHeights = new Map<string, number>();
  let cursorY = 122;
  for (const cluster of clusters) {
    const maxCellSize = Math.max(
      1,
      ...Array.from({ length: targetColumns }, (_, level) => cells.get(`${cluster}::${level}`)?.length ?? 0)
    );
    const laneHeight = Math.max(126, 74 + maxCellSize * 76);
    laneTops.set(cluster, cursorY);
    laneHeights.set(cluster, laneHeight);
    cursorY += laneHeight;
  }
  return {
    levels,
    columns,
    clusterOrder: clusters,
    laneTops,
    laneHeights,
    cells,
    columnCount: targetColumns,
    height: cursorY + 64
  } satisfies TreeProjection;
}

function drawElbowArrow(ctx: CanvasRenderingContext2D, from: SimNode, to: SimNode, alpha: number, width: number, color: string) {
  const startX = from.x + from.cardWidth / 2;
  const startY = from.y;
  const endX = to.x - to.cardWidth / 2 - 6;
  const endY = to.y;
  const midX = startX + Math.max(36, (endX - startX) * 0.5);
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(midX, startY);
  ctx.lineTo(midX, endY);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  if (endX > startX + 30) {
    const markerX = Math.min(endX - 18, startX + 54);
    ctx.beginPath();
    ctx.moveTo(markerX, startY);
    ctx.lineTo(markerX - 11, startY - 6);
    ctx.lineTo(markerX - 11, startY + 6);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(endX, endY);
  ctx.lineTo(endX - 13, endY - 7);
  ctx.lineTo(endX - 13, endY + 7);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawArrow(ctx: CanvasRenderingContext2D, from: SimNode, to: SimNode, alpha: number, width: number, color: string) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / dist;
  const uy = dy / dist;
  const startX = from.x + ux * (from.radius + 2);
  const startY = from.y + uy * (from.radius + 2);
  const endX = to.x - ux * (to.radius + 5);
  const endY = to.y - uy * (to.radius + 5);
  const mx = (startX + endX) / 2;
  const my = (startY + endY) / 2;
  const bend = Math.min(42, dist * 0.18);
  const cx = mx - uy * bend;
  const cy = my + ux * bend;

  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.quadraticCurveTo(cx, cy, endX, endY);
  ctx.stroke();

  const angle = Math.atan2(endY - cy, endX - cx);
  ctx.beginPath();
  ctx.moveTo(endX, endY);
  ctx.lineTo(endX - 8 * Math.cos(angle - 0.45), endY - 8 * Math.sin(angle - 0.45));
  ctx.lineTo(endX - 8 * Math.cos(angle + 0.45), endY - 8 * Math.sin(angle + 0.45));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha = 1;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines = 2) {
  const chars = Array.from(text);
  const lines: string[] = [];
  let line = "";
  for (const ch of chars) {
    const next = line + ch;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = ch;
      if (lines.length >= maxLines) break;
    } else {
      line = next;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  lines.forEach((lineText, index) => ctx.fillText(lineText, x, y + index * lineHeight));
}

type TechTreeNodeViewProps = {
  dimension?: string;
};

export function TechTreeNodeView({ dimension }: TechTreeNodeViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nodesRef = useRef<SimNode[]>([]);
  const frameRef = useRef(0);
  const [data, setData] = useState<TechTreeData | null>(null);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [batchLimit, setBatchLimit] = useState(999);
  const [autoPlay, setAutoPlay] = useState(false);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("force");

  useEffect(() => {
    let cancelled = false;
    const endpoint = dimension ? `/api/tech-tree?dimension=${encodeURIComponent(dimension)}` : "/api/tech-tree";
    fetch(endpoint, { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error(response.statusText);
        return response.json() as Promise<TechTreeData>;
      })
      .then((payload) => {
        if (!cancelled) {
          setData(payload);
          const maxBatch = Math.max(...payload.nodes.map((node) => batchRank(node.batch_id)));
          setBatchLimit(maxBatch);
        }
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "读取 tech-tree DB 失败"));
    return () => {
      cancelled = true;
    };
  }, [dimension]);

  const clusterKeys = useMemo(() => Object.keys(data?.clusters ?? {}).sort(), [data]);
  const maxBatch = useMemo(() => Math.max(0, ...(data?.nodes ?? []).map((node) => batchRank(node.batch_id))), [data]);
  const treeProjection = useMemo(() => (data ? makeTreeProjection(data.nodes, data.edges) : null), [data]);
  const canvasSize = useMemo(() => {
    if (layoutMode === "tree" && treeProjection) {
      return {
        width: Math.max(1500, treeProjection.columnCount * 255 + 320),
        height: Math.max(880, treeProjection.height)
      };
    }
    return { width: 1440, height: 880 };
  }, [layoutMode, treeProjection]);

  useEffect(() => {
    if (!data) return;
    const width = canvasSize.width;
    const height = canvasSize.height;
    const byCluster = new Map<string, number>();
    clusterKeys.forEach((cluster, index) => byCluster.set(cluster, index));
    const centerX = width / 2;
    const centerY = height / 2;
    const radiusX = width * 0.34;
    const radiusY = height * 0.31;
    nodesRef.current = data.nodes.map((node, index): SimNode => {
      const ci = byCluster.get(node.cluster) ?? 0;
      const batchIndex = batchRank(node.batch_id);
      const level = treeProjection?.levels.get(node.id) ?? 0;
      const cardWidth = layoutMode === "tree" ? 184 : 0;
      const cardHeight = layoutMode === "tree" ? 58 : 0;
      if (layoutMode === "tree" && treeProjection) {
        const cell = treeProjection.cells.get(`${node.cluster}::${level}`) ?? [];
        const order = Math.max(0, cell.indexOf(node.id));
        const laneTop = treeProjection.laneTops.get(node.cluster) ?? 122;
        const x = treeProjection.columnCount === 1 ? width / 2 : 230 + (level * (width - 300)) / (treeProjection.columnCount - 1);
        const y = laneTop + 62 + order * 76;
        return {
          ...node,
          x,
          y,
          vx: 0,
          vy: 0,
          tx: x,
          ty: y,
          radius: 10 + Math.min(8, node.in_degree + node.out_degree),
          cardWidth,
          cardHeight,
          level,
          color: PALETTE[ci % PALETTE.length],
          batchIndex
        };
      }
      const clusterAngle = -Math.PI / 2 + (Math.PI * 2 * ci) / Math.max(1, clusterKeys.length);
      const ring = 0.72 + (batchIndex % 5) * 0.055;
      const jitter = ((index * 47) % 29) / 29 - 0.5;
      return {
        ...node,
        x: centerX + Math.cos(clusterAngle + jitter * 0.38) * radiusX * ring,
        y: centerY + Math.sin(clusterAngle + jitter * 0.38) * radiusY * ring,
        vx: 0,
        vy: 0,
        tx: centerX + Math.cos(clusterAngle) * radiusX * ring,
        ty: centerY + Math.sin(clusterAngle) * radiusY * ring,
        radius: 8 + Math.min(9, node.in_degree + node.out_degree) * 1.2,
        cardWidth,
        cardHeight,
        level,
        color: PALETTE[ci % PALETTE.length],
        batchIndex
      };
    });
  }, [data, clusterKeys, layoutMode, treeProjection, canvasSize]);

  useEffect(() => {
    if (!data) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const renderCtx = ctx;
    const graph = data;
    let raf = 0;
    const width = canvasSize.width;
    const height = canvasSize.height;
    const idToNode = new Map<string, SimNode>();

    function step() {
      frameRef.current += 1;
      const t = frameRef.current;
      if (autoPlay && t % 90 === 0) {
        setBatchLimit((current) => (current >= maxBatch ? 0 : current + 1));
      }

      renderCtx.clearRect(0, 0, width, height);
      const gradient = renderCtx.createRadialGradient(width * 0.35, height * 0.2, 40, width / 2, height / 2, width * 0.75);
      gradient.addColorStop(0, "#17324a");
      gradient.addColorStop(0.55, "#0a1723");
      gradient.addColorStop(1, "#05080f");
      renderCtx.fillStyle = gradient;
      renderCtx.fillRect(0, 0, width, height);

      idToNode.clear();
      const visibleNodes = nodesRef.current.filter((node) => node.batchIndex <= batchLimit);
      for (const node of nodesRef.current) idToNode.set(node.id, node);

      if (layoutMode === "tree" && treeProjection) {
        treeProjection.clusterOrder.forEach((cluster, index) => {
          const top = treeProjection.laneTops.get(cluster) ?? 122;
          const laneHeight = treeProjection.laneHeights.get(cluster) ?? 126;
          renderCtx.fillStyle = index % 2 === 0 ? "rgba(139, 213, 255, 0.035)" : "rgba(246, 193, 119, 0.026)";
          renderCtx.fillRect(0, top, width, laneHeight);
          renderCtx.strokeStyle = "rgba(139, 213, 255, 0.13)";
          renderCtx.lineWidth = 1;
          renderCtx.beginPath();
          renderCtx.moveTo(0, top);
          renderCtx.lineTo(width, top);
          renderCtx.stroke();
          renderCtx.fillStyle = "rgba(238,246,255,0.84)";
          renderCtx.font = "900 15px ui-sans-serif, system-ui";
          renderCtx.textAlign = "left";
          wrapText(renderCtx, clusterLabel(cluster), 28, top + 35, 150, 18, 2);
          renderCtx.fillStyle = "rgba(139, 213, 255, 0.46)";
          renderCtx.font = "800 11px ui-sans-serif, system-ui";
          renderCtx.fillText("cluster swimlane", 28, top + laneHeight - 20);
        });
        for (let level = 0; level < treeProjection.columnCount; level += 1) {
          const x = treeProjection.columnCount === 1 ? width / 2 : 230 + (level * (width - 300)) / (treeProjection.columnCount - 1);
          renderCtx.strokeStyle = "rgba(139, 213, 255, 0.10)";
          renderCtx.lineWidth = 1;
          renderCtx.beginPath();
          renderCtx.moveTo(x, 98);
          renderCtx.lineTo(x, height - 48);
          renderCtx.stroke();
          renderCtx.fillStyle = "rgba(139, 213, 255, 0.72)";
          renderCtx.font = "800 13px ui-sans-serif, system-ui";
          renderCtx.textAlign = "center";
          renderCtx.fillText(TREE_TIER_LABELS[level] ?? `Level ${level + 1}`, x, 78);
        }
        for (const node of visibleNodes) {
          node.x += (node.tx - node.x) * 0.18;
          node.y += (node.ty - node.y) * 0.18;
        }
      } else {
        // Force pass: cluster anchors + mild edge tension + collision.
        for (const node of visibleNodes) {
          node.vx += (node.tx - node.x) * 0.002;
          node.vy += (node.ty - node.y) * 0.002;
        }
        for (const edge of graph.edges) {
          const from = idToNode.get(edge.from_node_id);
          const to = idToNode.get(edge.to_node_id);
          if (!from || !to || from.batchIndex > batchLimit || to.batchIndex > batchLimit) continue;
          const dx = to.x - from.x;
          const dy = to.y - from.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const target = 110 + Math.min(80, (from.radius + to.radius) * 3);
          const force = (dist - target) * 0.0008;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          from.vx += fx;
          from.vy += fy;
          to.vx -= fx;
          to.vy -= fy;
        }
        for (let i = 0; i < visibleNodes.length; i += 1) {
          for (let j = i + 1; j < visibleNodes.length; j += 1) {
            const a = visibleNodes[i];
            const b = visibleNodes[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d2 = dx * dx + dy * dy || 1;
            const minD = a.radius + b.radius + 28;
            if (d2 < minD * minD) {
              const d = Math.sqrt(d2);
              const push = (minD - d) * 0.012;
              const px = (dx / d) * push;
              const py = (dy / d) * push;
              a.vx -= px;
              a.vy -= py;
              b.vx += px;
              b.vy += py;
            }
          }
        }
        for (const node of visibleNodes) {
          node.vx *= 0.86;
          node.vy *= 0.86;
          node.x += node.vx;
          node.y += node.vy;
        }
      }

      const visibleIds = new Set(visibleNodes.map((node) => node.id));
      for (const edge of graph.edges) {
        if (!visibleIds.has(edge.from_node_id) || !visibleIds.has(edge.to_node_id)) continue;
        const from = idToNode.get(edge.from_node_id);
        const to = idToNode.get(edge.to_node_id);
        if (!from || !to) continue;
        const active = selectedId === from.id || selectedId === to.id || hoverId === from.id || hoverId === to.id;
        const alpha = active ? 0.92 : EDGE_ALPHA[edge.strength] ?? 0.3;
        const widthLine = (EDGE_WIDTH[edge.strength] ?? 1) * (active ? 1.8 : 1);
        if (layoutMode === "tree") {
          drawElbowArrow(renderCtx, from, to, active ? 0.95 : Math.max(alpha, 0.46), Math.max(widthLine, 1.35), active ? "#f6c177" : "#a9d1f6");
        } else {
          drawArrow(renderCtx, from, to, alpha, widthLine, active ? "#f6c177" : "#86a8c8");
        }
      }

      for (const node of visibleNodes) {
        const active = selectedId === node.id || hoverId === node.id;
        const frontier = node.out_degree === 0;
        const pulse = 1 + Math.sin(t * 0.04 + node.batchIndex) * 0.06;
        renderCtx.save();
        renderCtx.translate(node.x, node.y);
        if (layoutMode === "tree") {
          const w = node.cardWidth;
          const h = node.cardHeight;
          renderCtx.fillStyle = active ? "rgba(78, 56, 34, 0.98)" : "rgba(17, 36, 54, 0.96)";
          renderCtx.strokeStyle = active ? "#ffffff" : frontier ? "#ffd166" : node.color;
          renderCtx.lineWidth = active ? 3 : frontier ? 2 : 1.4;
          renderCtx.beginPath();
          renderCtx.roundRect(-w / 2, -h / 2, w, h, 14);
          renderCtx.fill();
          renderCtx.stroke();
          renderCtx.fillStyle = node.color;
          renderCtx.globalAlpha = 0.9;
          renderCtx.beginPath();
          renderCtx.roundRect(-w / 2, -h / 2, 10, h, 14);
          renderCtx.fill();
          renderCtx.globalAlpha = 1;
          renderCtx.fillStyle = "rgba(180,225,255,0.92)";
          renderCtx.font = "800 10px ui-sans-serif, system-ui";
          renderCtx.textAlign = "left";
          renderCtx.textBaseline = "alphabetic";
          renderCtx.fillText(node.id, -w / 2 + 15, -h / 2 + 17);
          renderCtx.fillStyle = "#ffffff";
          renderCtx.font = "800 12px ui-sans-serif, system-ui";
          renderCtx.textAlign = "left";
          wrapText(renderCtx, node.label, -w / 2 + 15, -h / 2 + 35, w - 26, 15, 2);
          renderCtx.restore();
          continue;
        }
        renderCtx.fillStyle = "rgba(0,0,0,0.28)";
        renderCtx.beginPath();
        renderCtx.arc(3, 5, node.radius * 1.36, 0, Math.PI * 2);
        renderCtx.fill();
        renderCtx.strokeStyle = active ? "#ffffff" : frontier ? "#ffd166" : node.color;
        renderCtx.lineWidth = active ? 4 : frontier ? 2.5 : 1.5;
        renderCtx.fillStyle = node.color;
        renderCtx.globalAlpha = active ? 1 : 0.88;
        renderCtx.beginPath();
        renderCtx.arc(0, 0, node.radius * pulse, 0, Math.PI * 2);
        renderCtx.fill();
        renderCtx.stroke();
        renderCtx.globalAlpha = 1;
        renderCtx.fillStyle = "#07111a";
        renderCtx.font = "700 11px ui-sans-serif, system-ui";
        renderCtx.textAlign = "center";
        renderCtx.textBaseline = "middle";
        renderCtx.fillText(node.id.replace(/^L/, "L"), 0, 0);
        if (active || node.radius > 15) {
          renderCtx.fillStyle = "rgba(5,10,18,0.78)";
          const labelWidth = Math.min(170, 54 + node.label.length * 12);
          renderCtx.beginPath();
          renderCtx.roundRect(-labelWidth / 2, node.radius + 9, labelWidth, 42, 9);
          renderCtx.fill();
          renderCtx.fillStyle = "#eef6ff";
          renderCtx.font = "12px ui-sans-serif, system-ui";
          wrapText(renderCtx, node.label, 0, node.radius + 25, labelWidth - 14, 15, 2);
        }
        renderCtx.restore();
      }

      renderCtx.fillStyle = "rgba(238,246,255,0.92)";
      renderCtx.font = "800 28px ui-sans-serif, system-ui";
      renderCtx.fillText(`儿童发展科技树 · ${VIEW_LABELS[graph.view] ?? graph.view} ${layoutMode === "tree" ? "阅读树" : "星云图"}`, 32, 48);
      renderCtx.font = "14px ui-sans-serif, system-ui";
      renderCtx.fillStyle = "rgba(210,224,244,0.82)";
      renderCtx.fillText(`${visibleNodes.length}/${graph.counts.nodes} nodes · ${graph.counts.edges} original edges · batch ≤ ${batchLimit} · ${layoutMode === "tree" ? "layout only, DB unchanged" : "force layout"}`, 34, 74);

      raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [data, batchLimit, autoPlay, selectedId, hoverId, maxBatch, layoutMode, treeProjection, canvasSize]);

  function canvasPoint(event: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height
    };
  }

  function findNodeAt(x: number, y: number) {
    const visible = nodesRef.current.filter((node) => node.batchIndex <= batchLimit);
    for (let index = visible.length - 1; index >= 0; index -= 1) {
      const node = visible[index];
      if (layoutMode === "tree") {
        if (Math.abs(node.x - x) <= node.cardWidth / 2 && Math.abs(node.y - y) <= node.cardHeight / 2) return node;
        continue;
      }
      if (Math.hypot(node.x - x, node.y - y) <= node.radius + 12) return node;
    }
    return null;
  }

  const selected = data?.nodes.find((node) => node.id === selectedId) ?? data?.nodes.find((node) => node.id === hoverId) ?? null;
  const visibleNodes = data?.nodes.filter((node) => batchRank(node.batch_id) <= batchLimit) ?? [];
  const frontierCount = visibleNodes.filter((node) => node.out_degree === 0).length;

  if (error) {
    return <main className="tech-tree-page"><div className="tech-tree-error">{error}</div></main>;
  }

  if (!data) {
    return <main className="tech-tree-page"><div className="tech-tree-loading">读取 child-development-tech-tree.db…</div></main>;
  }

  return (
    <main className="tech-tree-page">
      <section className="tech-tree-header">
        <div>
          <p className="eyebrow">DB-driven dimension node view</p>
          <h1>{VIEW_LABELS[data.view] ?? data.view} · 儿童发展科技树</h1>
          <p>一个维度一个 view。节点是客观能力图谱，边是概率拓扑，不是孩子评分。</p>
        </div>
        <div className="tech-tree-stats">
          <strong>{data.counts.nodes}</strong><span>nodes</span>
          <strong>{data.counts.edges}</strong><span>edges</span>
          <strong>{frontierCount}</strong><span>frontier</span>
        </div>
      </section>

      <section className="tech-tree-toolbar">
        <a className="view-link" href="/tech-tree">全图</a>
        <a className="view-link" href="/tech-tree/body-senses">身体与感知</a>
        <a className="view-link" href="/tech-tree/social-emotional">情绪/社会</a>
        <a className="view-link" href="/tech-tree/language-symbols">语言与符号</a>
        <a className="view-link" href="/tech-tree/parent-environment-response">父母/环境</a>
        <div className="layout-toggle" role="group" aria-label="layout mode">
          <button
            type="button"
            className={layoutMode === "force" ? "active" : ""}
            onClick={() => setLayoutMode("force")}
          >
            星云图
          </button>
          <button
            type="button"
            className={layoutMode === "tree" ? "active" : ""}
            onClick={() => {
              setLayoutMode("tree");
              setBatchLimit(maxBatch);
              setAutoPlay(false);
            }}
          >
            阅读树
          </button>
        </div>
        <button type="button" className={autoPlay ? "active" : ""} onClick={() => setAutoPlay((value) => !value)}>
          {autoPlay ? "暂停生长" : "播放生长"}
        </button>
        <label>
          batch reveal
          <input
            type="range"
            min={0}
            max={maxBatch}
            value={Math.min(batchLimit, maxBatch)}
            onChange={(event) => {
              setAutoPlay(false);
              setBatchLimit(Number(event.target.value));
            }}
          />
        </label>
        <button type="button" onClick={() => { setBatchLimit(maxBatch); setAutoPlay(false); }}>显示全图</button>
      </section>

      <section className="tech-tree-layout">
        <div className="tech-tree-canvas-shell">
          <canvas
            ref={canvasRef}
            width={canvasSize.width}
            height={canvasSize.height}
            onMouseMove={(event) => {
              const point = canvasPoint(event);
              setHoverId(findNodeAt(point.x, point.y)?.id ?? null);
            }}
            onMouseLeave={() => setHoverId(null)}
            onClick={(event) => {
              const point = canvasPoint(event);
              setSelectedId(findNodeAt(point.x, point.y)?.id ?? null);
            }}
          />
        </div>
        <aside className="tech-tree-sidepanel">
          <h2>{selected ? `${selected.id} · ${selected.label}` : "节点详情"}</h2>
          {selected ? (
            <>
              <p className="node-cluster">{clusterLabel(selected.cluster)} · {selected.batch_id}</p>
              <p>{selected.check_text}</p>
              {selected.source_granularity ? <p className="muted">source: {selected.source_granularity}</p> : null}
              {selected.forbidden?.length ? <p className="guardrail">禁：{selected.forbidden.join(" / ")}</p> : null}
            </>
          ) : (
            <p className="muted">点击节点查看 check text、来源粒度和禁用标签。金色边框是当前 frontier。</p>
          )}
          <h3>Clusters</h3>
          <div className="cluster-list">
            {clusterKeys.map((cluster, index) => (
              <div key={cluster} className="cluster-row">
                <i style={{ background: PALETTE[index % PALETTE.length] }} />
                <span>{clusterLabel(cluster)}</span>
                <b>{data.clusters[cluster]}</b>
              </div>
            ))}
          </div>
        </aside>
      </section>
    </main>
  );
}
