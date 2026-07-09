"use client";

import {
  Activity,
  BookOpen,
  Brain,
  CheckCircle2,
  CircleSlash,
  Compass,
  Heart,
  Home,
  Layers,
  ListChecks,
  LockKeyhole,
  MessageCircle,
  NotebookTabs,
  Network,
  Palette,
  Pencil,
  RefreshCw,
  Search,
  Telescope,
  Users,
  X,
  type LucideIcon
} from "lucide-react";
import { ChangeEvent, FormEvent, MouseEvent, useEffect, useRef, useState } from "react";
import { dimensionLabels, dimensions, insightStatuses, pblProjectStatuses, type Dimension, type PblProjectStatus } from "@/lib/domain";
import { formatLogDate } from "@/lib/format-date";
import type { RecordField, RecordSchema } from "@/lib/pbl-projects";

type Child = {
  id: string;
  name_or_nickname: string;
  birthday?: string | null;
  notes?: string | null;
  is_active: boolean;
};

type RawLog = {
  id: string;
  child_id: string;
  content: string;
  occurred_at?: number | null;
  recorded_at: number;
  source: string;
  scene?: string | null;
  participants?: string[] | string | null;
  metadata?: Record<string, unknown>;
  deleted_at?: number | null;
  insight_count?: number;
  linked_insights?: Insight[];
};

type Insight = {
  id: string;
  child_id: string;
  source_log_ids: string[];
  source_log_snapshots: unknown[];
  current_source_logs?: Array<RawLog | null>;
  primary_dimension: keyof typeof dimensionLabels;
  secondary_dimensions: string[];
  title: string;
  evidence: string;
  interpretation: string;
  follow_up_observation: string;
  status: string;
  generated_by: string;
  model?: string | null;
  generated_at: number;
  deleted_at?: number | null;
};

type PblProjectSummary = {
  id: string;
  title: string;
  status: PblProjectStatus;
  child_id: string;
  created_at: string;
  updated_at: string;
  tags: string[];
  linked_raw_log_ids: string[];
  linked_insight_ids: string[];
};

type PblRecord = {
  record_id: string;
  project_id: string;
  schema_version: number;
  submission_index: number;
  submitted_at: string;
  session_label?: string | null;
  answers: Record<string, unknown>;
  raw_log_id: string;
  created_by: string;
};

type PblProjectDetail = {
  project: PblProjectSummary;
  record_schema: RecordSchema;
  plan_markdown?: string;
  records?: PblRecord[];
  linked_raw_logs?: Array<RawLog | null>;
  linked_insights?: Array<Insight | null>;
};

type TechTreeEdge = {
  id: string;
  from_node_id: string;
  to_node_id: string;
  edge_type: string;
  strength: string;
  rationale: string;
};

type DevelopmentMapNode = {
  id: string;
  label: string;
  english?: string | null;
  check_text: string;
  domain: string;
  cluster: string;
  source_granularity?: string | null;
  batch_id?: string | null;
  in_degree: number;
  out_degree: number;
  flag_type?: "baseline" | "observed" | "proximal" | "not_relevant" | null;
  direct_flag_updated_at?: number | null;
  derived_status: "proximal" | "direct" | "recurring" | "evidenced" | "not_relevant" | "unmapped";
  insight_links: Array<{
    id: string;
    insight_id: string;
    updated_at: number;
    insight: Pick<Insight, "id" | "title" | "evidence" | "interpretation" | "status" | "primary_dimension" | "generated_at">;
  }>;
};

type DevelopmentMap = {
  child: Child;
  counts: {
    nodes: number;
    edges: number;
    flags: number;
    insight_links: number;
  };
  groups: Record<DevelopmentMapNode["derived_status"], string[]>;
  nodes: DevelopmentMapNode[];
  edges: TechTreeEdge[];
};

type View = "timeline" | "insights" | "pbl-projects" | "map";
type MapTransitionState = {
  node: DevelopmentMapNode;
  from: DOMRect;
  to: DOMRect;
  phase: "ready" | "run";
} | null;
type SnapshotModalState = {
  title: string;
  ids: string[];
  snapshots: unknown[];
  current?: Array<{ deleted_at?: number | null } | null>;
} | null;

const dimensionIcons: Record<Dimension, LucideIcon> = {
  body_senses: Activity,
  language_symbols: MessageCircle,
  cognition_exploration: Telescope,
  learning_execution: ListChecks,
  emotion_self: Heart,
  social_relationships: Users,
  creative_expression: Palette,
  parent_environment_response: Home
};

const dimensionShortLabels: Record<Dimension, string> = {
  body_senses: "身体感官",
  language_symbols: "语言符号",
  cognition_exploration: "认知探索",
  learning_execution: "学习执行",
  emotion_self: "情绪自我",
  social_relationships: "社会关系",
  creative_expression: "创造表达",
  parent_environment_response: "环境响应"
};

const statusLabels: Record<string, string> = {
  draft: "草稿",
  accepted: "已接受",
  rejected: "已拒绝",
  superseded: "已替代",
  done: "已完成"
};

const projectStatusLabels: Record<PblProjectStatus, string> = {
  planned: "计划中",
  active: "进行中",
  completed: "已完成"
};

const mapStatusLabels: Record<DevelopmentMapNode["derived_status"], string> = {
  proximal: "最近发展区",
  recurring: "持续出现",
  evidenced: "有证据",
  direct: "已点亮",
  not_relevant: "暂不关注",
  unmapped: "未关联"
};

const flagTypeLabels: Record<NonNullable<DevelopmentMapNode["flag_type"]>, string> = {
  baseline: "基础点亮",
  observed: "直接观察",
  proximal: "最近发展区",
  not_relevant: "暂不关注"
};

const mapGroupOrder: Array<Exclude<DevelopmentMapNode["derived_status"], "unmapped">> = [
  "proximal",
  "recurring",
  "evidenced",
  "direct",
  "not_relevant"
];

const techTreeDomainLabels: Record<string, string> = {
  ...dimensionLabels,
  emotion_self__social_relationships: "情绪/社会"
};

function snapshotTitle(snapshot: unknown) {
  if (!snapshot || typeof snapshot !== "object") return "快照";
  const record = snapshot as Record<string, unknown>;
  if (record.title) return String(record.title);
  if (record.scene) return `${String(record.scene)}记录`;
  return "记录内容";
}

function snapshotBody(snapshot: unknown) {
  if (!snapshot || typeof snapshot !== "object") return "";
  const record = snapshot as Record<string, unknown>;
  const parts = [
    record.content,
    record.evidence,
    record.interpretation,
    record.follow_up_observation,
    record.why_now,
    record.suggested_next_step
  ].filter(Boolean);
  return parts.map(String).join("\n\n");
}

export function ObservationApp() {
  const [token, setToken] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [authRequired, setAuthRequired] = useState(false);
  const [view, setView] = useState<View>("timeline");
  const [children, setChildren] = useState<Child[]>([]);
  const [rawLogs, setRawLogs] = useState<RawLog[]>([]);
  const [insights, setInsights] = useState<Insight[]>([]);
  const [navInsights, setNavInsights] = useState<Insight[]>([]);
  const [pblProjects, setPblProjects] = useState<PblProjectSummary[]>([]);
  const [selectedPblProjectId, setSelectedPblProjectId] = useState<string | null>(null);
  const [pblProjectDetail, setPblProjectDetail] = useState<PblProjectDetail | null>(null);
  const [pblRecordAnswers, setPblRecordAnswers] = useState<Record<string, unknown>>({});
  const [pblRecordLabel, setPblRecordLabel] = useState("");
  const [submittingPblRecord, setSubmittingPblRecord] = useState(false);
  const [developmentMap, setDevelopmentMap] = useState<DevelopmentMap | null>(null);
  const [mapAnchorId, setMapAnchorId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [dimension, setDimension] = useState("");
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");
  const [savingStatus, setSavingStatus] = useState<Record<string, boolean>>({});
  const [snapshotModal, setSnapshotModal] = useState<SnapshotModalState>(null);
  const [editingChildName, setEditingChildName] = useState(false);
  const [childNameInput, setChildNameInput] = useState("");
  const [savingChildName, setSavingChildName] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem("pbl-so-token");
    if (stored) {
      setToken(stored);
      setTokenInput(stored);
    }
  }, []);

  const activeChild = children.find((child) => child.is_active) ?? children[0];
  const dimensionCounts = dimensions.reduce<Record<Dimension, number>>(
    (counts, key) => {
      counts[key] = navInsights.filter((item) => item.primary_dimension === key).length;
      return counts;
    },
    {} as Record<Dimension, number>
  );

  async function api<T>(path: string, init?: RequestInit): Promise<T> {
    const headers = {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {})
    };
    const response = await fetch(path, {
      ...init,
      headers
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: response.statusText }));
      if (response.status === 401) setAuthRequired(true);
      throw new Error(error.error ?? response.statusText);
    }
    return response.json();
  }

  async function refresh() {
    try {
      const navQuery = query ? `?q=${encodeURIComponent(query)}` : "";
      const [childData, rawData, insightData, navInsightData, pblProjectData, mapData] = await Promise.all([
        api<Child[]>("/api/children"),
        api<RawLog[]>(`/api/raw-logs${navQuery}`),
        api<Insight[]>(
          `/api/insights?${new URLSearchParams({
            ...(query ? { q: query } : {}),
            ...(dimension ? { primary_dimension: dimension } : {}),
            ...(status ? { status } : {})
          })}`
        ),
        api<Insight[]>(`/api/insights${navQuery}`),
        api<PblProjectSummary[]>(
          `/api/pbl-projects?${new URLSearchParams({
            ...(query ? { q: query } : {}),
            ...(view === "pbl-projects" && status ? { status } : {})
          })}`
        ),
        api<DevelopmentMap>("/api/development-map")
      ]);
      setChildren(childData);
      setRawLogs(rawData);
      setInsights(insightData);
      setNavInsights(navInsightData);
      setPblProjects(pblProjectData);
      setDevelopmentMap(mapData);
      setAuthRequired(false);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "读取失败");
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, query, dimension, status]);

  useEffect(() => {
    if (view !== "pbl-projects" || authRequired) return;
    const projectId = selectedPblProjectId ?? pblProjects[0]?.id ?? null;
    if (!projectId) {
      setSelectedPblProjectId(null);
      setPblProjectDetail(null);
      return;
    }
    if (selectedPblProjectId !== projectId) setSelectedPblProjectId(projectId);
    api<PblProjectDetail>(
      `/api/pbl-projects/${projectId}?include_plan=true&include_records=recent&include_raw_logs=true&include_insights=true`
    )
      .then((detail) => {
        setPblProjectDetail(detail);
        setPblRecordAnswers({});
        setPblRecordLabel("");
      })
      .catch((error) => setMessage(error instanceof Error ? error.message : "读取 PBL 项目失败"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, token, authRequired, selectedPblProjectId, pblProjects]);

  useEffect(() => {
    if (!developmentMap) return;
    if (mapAnchorId && developmentMap.nodes.some((node) => node.id === mapAnchorId)) return;
    const firstGroupedId = mapGroupOrder.flatMap((status) => developmentMap.groups[status] ?? [])[0];
    setMapAnchorId(firstGroupedId ?? developmentMap.nodes[0]?.id ?? null);
  }, [developmentMap, mapAnchorId]);

  useEffect(() => {
    if (!snapshotModal) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSnapshotModal(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [snapshotModal]);

  function saveToken(event: FormEvent) {
    event.preventDefault();
    window.localStorage.setItem("pbl-so-token", tokenInput);
    setToken(tokenInput);
    setAuthRequired(false);
  }

  function clearToken() {
    window.localStorage.removeItem("pbl-so-token");
    setToken("");
    setTokenInput("");
    setAuthRequired(false);
  }

  function startEditingChildName() {
    if (!activeChild) return;
    setChildNameInput(activeChild.name_or_nickname);
    setEditingChildName(true);
  }

  async function saveChildName(event: FormEvent) {
    event.preventDefault();
    if (!activeChild || savingChildName) return;
    const nextName = childNameInput.trim();
    if (!nextName) {
      setMessage("孩子名字不能为空");
      return;
    }
    setSavingChildName(true);
    await api<Child>(`/api/children/${activeChild.id}`, {
      method: "PATCH",
      body: JSON.stringify({ name_or_nickname: nextName })
    })
      .then((child) => {
        setChildren((current) => current.map((item) => (item.id === child.id ? child : item)));
        setEditingChildName(false);
        setMessage("");
        void refresh();
      })
      .catch((error) => setMessage(error instanceof Error ? error.message : "孩子名字保存失败"))
      .finally(() => setSavingChildName(false));
  }

  async function updateInsightStatus(item: Insight, nextStatus: string) {
    if (nextStatus === item.status || savingStatus[item.id]) return;
    setSavingStatus((current) => ({ ...current, [item.id]: true }));
    setInsights((current) => current.map((insight) => (insight.id === item.id ? { ...insight, status: nextStatus } : insight)));
    await api<Insight>(`/api/insights/${item.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        status: nextStatus
      })
    })
      .then(() => refresh())
      .catch((error) => {
        setMessage(error instanceof Error ? error.message : "状态保存失败");
        void refresh();
      })
      .finally(() => setSavingStatus((current) => ({ ...current, [item.id]: false })));
  }

  async function submitPblRecord(event: FormEvent) {
    event.preventDefault();
    if (!pblProjectDetail || submittingPblRecord) return;
    setSubmittingPblRecord(true);
    await api(`/api/pbl-projects/${pblProjectDetail.project.id}/records`, {
      method: "POST",
      body: JSON.stringify({
        answers: pblRecordAnswers,
        session_label: pblRecordLabel || null,
        created_by: "web"
      })
    })
      .then(() =>
        api<PblProjectDetail>(
          `/api/pbl-projects/${pblProjectDetail.project.id}?include_plan=true&include_records=recent&include_raw_logs=true&include_insights=true`
        )
      )
      .then((detail) => {
        setPblProjectDetail(detail);
        setPblRecordAnswers({});
        setPblRecordLabel("");
        void refresh();
      })
      .catch((error) => setMessage(error instanceof Error ? error.message : "提交 PBL 记录失败"))
      .finally(() => setSubmittingPblRecord(false));
  }

  if (authRequired) {
    return (
      <main className="auth-page">
        <section className="auth-panel">
          <div className="brand-mark">
            <Compass size={22} />
          </div>
          <h1>养育罗盘</h1>
          <p>当前实例启用了 LOCAL_AUTH_TOKEN。输入本地 token 后才能访问审计视图。</p>
          <form onSubmit={saveToken} className="token-form">
            <label htmlFor="token">Local token</label>
            <input
              id="token"
              value={tokenInput}
              onChange={(event) => setTokenInput(event.target.value)}
              placeholder="粘贴本地 token"
            />
            <button type="submit">
              <LockKeyhole size={16} />
              进入本地系统
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-row">
            <Compass size={22} />
            <span>养育罗盘</span>
          </div>
          {activeChild ? (
            <div className="active-child-editor">
              {editingChildName ? (
                <form onSubmit={saveChildName}>
                  <input
                    aria-label="孩子名字"
                    value={childNameInput}
                    onChange={(event) => setChildNameInput(event.target.value)}
                    disabled={savingChildName}
                  />
                  <button type="submit" disabled={savingChildName || !childNameInput.trim()}>
                    保存
                  </button>
                  <button type="button" onClick={() => setEditingChildName(false)} disabled={savingChildName}>
                    取消
                  </button>
                </form>
              ) : (
                <p>
                  当前孩子：<strong>{activeChild.name_or_nickname}</strong>
                  <button type="button" onClick={startEditingChildName} title="修改孩子名字">
                    <Pencil size={14} />
                  </button>
                </p>
              )}
            </div>
          ) : (
            <p>正在准备默认孩子档案…</p>
          )}
        </div>

        <nav className="sidebar-nav" aria-label="主要视图">
          <button
            className={view === "timeline" ? "active" : ""}
            onClick={() => {
              setView("timeline");
              setDimension("");
              setStatus("");
            }}
          >
            <BookOpen size={16} />
            <span className="nav-label">养育日志</span>
            <span className="nav-count">{rawLogs.length}</span>
          </button>

          <button
            className={view === "insights" ? "active" : ""}
            onClick={() => {
              setView("insights");
              setDimension("");
              setStatus("");
            }}
          >
            <Brain size={16} />
            <span className="nav-label">养育洞察</span>
            <span className="nav-count">{navInsights.length}</span>
          </button>

          <div className="dimension-nav" aria-label="养育洞察二级导航">
            <button
              className={view === "insights" && !dimension ? "active" : ""}
              onClick={() => {
                setView("insights");
                setDimension("");
                setStatus("");
              }}
            >
              <Layers size={14} />
              <span className="nav-label">所有</span>
              <span className="nav-count">{navInsights.length}</span>
            </button>
            {dimensions.map((key) => (
              <DimensionNavButton
                key={key}
                count={dimensionCounts[key]}
                icon={dimensionIcons[key]}
                isActive={view === "insights" && dimension === key}
                label={dimensionLabels[key]}
                onClick={() => {
                  setView("insights");
                  setDimension(key);
                  setStatus("");
                }}
              />
            ))}
          </div>

          <button
            className={view === "pbl-projects" ? "active" : ""}
            onClick={() => {
              setView("pbl-projects");
              setDimension("");
              setStatus("");
            }}
          >
            <NotebookTabs size={16} />
            <span className="nav-label">PBL 项目</span>
            <span className="nav-count">{pblProjects.length}</span>
          </button>

          <button
            className={view === "map" ? "active" : ""}
            onClick={() => {
              setView("map");
              setDimension("");
              setStatus("");
            }}
          >
            <Network size={16} />
            <span className="nav-label">发展图谱</span>
            <span className="nav-count">{developmentMap?.groups.proximal.length ?? 0}</span>
          </button>
        </nav>

        <div className="sidebar-actions" aria-label="系统操作">
          <button onClick={() => void refresh()} title="刷新数据">
            <RefreshCw size={16} />
            <span>刷新</span>
          </button>
          {token || authRequired ? (
          <button onClick={clearToken}>
            <span>清除 token</span>
          </button>
          ) : null}
        </div>
      </aside>

      <section className="main-panel">
      {message ? <div className="notice">{message}</div> : null}

      <section className="toolbar">
        <div className="searchbox">
          <Search size={16} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索 raw、洞察或 PBL 项目" />
        </div>
        {view === "insights" || view === "pbl-projects" ? (
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">全部状态</option>
            {(view === "insights" ? insightStatuses : pblProjectStatuses).map((item) => (
              <option key={item} value={item}>
                {statusLabels[item] ?? projectStatusLabels[item as PblProjectStatus] ?? item}
              </option>
            ))}
          </select>
        ) : null}
      </section>

      {view === "timeline" ? (
        <section className="workspace timeline-only">
          <section className="timeline">
            {rawLogs.length ? rawLogs.map((item) => (
              <article className="log-row" key={item.id}>
                <header className="log-header">
                  <time>{formatLogDate(item.occurred_at ?? item.recorded_at)}</time>
                  <div className="log-context">
                    <span>{item.source}</span>
                    {item.scene ? <span>{item.scene}</span> : null}
                  </div>
                </header>
                <p className="log-content">{item.content}</p>
                <div className="log-stats" aria-label="关联数据">
                  <span>
                    <Brain size={14} />
                    {item.insight_count ?? 0} 条养育洞察
                  </span>
                </div>
              </article>
            )) : (
              <EmptyStateCard
                title="还没有养育日志"
                description="这是 agent 驱动的本地资料库。请在 agent 里使用 pbl-router，让它选择合适的 PBL skill 并通过 MCP 写入第一条 raw 观察；审计 view 会在这里显示来源、场景和后续洞察数量。"
              />
            )}
          </section>
        </section>
      ) : null}

      {view === "insights" ? (
        <section className="workspace list-view">
          {insights.length ? insights.map((item) => (
            <article className="entity-card" key={item.id}>
              <div className="entity-head">
                <div>
                  <DimensionChip dimension={item.primary_dimension} />
                  <h3>{item.title}</h3>
                </div>
                <StatusSelect
                  disabled={Boolean(savingStatus[item.id])}
                  onChange={(nextStatus) => void updateInsightStatus(item, nextStatus)}
                  statuses={insightStatuses}
                  value={item.status}
                />
              </div>
              <ReadOnlyField label="证据" value={item.evidence} />
              <ReadOnlyField label="解释" value={item.interpretation} />
              <ReadOnlyField label="继续观察" value={item.follow_up_observation} />
              <SourceButton
                label="查看来源日志"
                onClick={() =>
                  setSnapshotModal({
                    title: "来源日志",
                    ids: item.source_log_ids,
                    snapshots: item.source_log_snapshots,
                    current: item.current_source_logs
                  })
                }
              />
            </article>
          )) : (
            <EmptyStateCard
              title="还没有养育洞察"
              description="洞察不是在网页里手工编写的。请让 agent 使用 pbl-router 进入合适流程，基于 raw 观察生成解释、证据和继续观察建议；你在这里审计状态和追溯来源。"
            />
          )}
        </section>
      ) : null}

      {view === "pbl-projects" ? (
        <section className={pblProjects.length ? "workspace pbl-project-workspace" : "workspace pbl-project-empty-workspace"}>
          {pblProjects.length ? (
            <>
              <section className="project-list" aria-label="PBL 项目列表">
                <header className="project-list-head">
                  <span>PBL 项目</span>
                  <b>{pblProjects.length}</b>
                </header>
                {pblProjects.map((project) => (
                  <button
                    type="button"
                    className={selectedPblProjectId === project.id ? "project-row active" : "project-row"}
                    key={project.id}
                    onClick={() => setSelectedPblProjectId(project.id)}
                  >
                    <span className="project-row-main">
                      <span className="project-row-title">
                        <strong>{project.title}</strong>
                        <em data-status={project.status}>{projectStatusLabels[project.status]}</em>
                      </span>
                      <span className="project-row-tags" aria-label="项目标签">
                        {(project.tags.length ? project.tags : [project.id]).map((tag) => (
                          <small key={tag}>{tag}</small>
                        ))}
                      </span>
                    </span>
                  </button>
                ))}
              </section>
              <PblProjectDetailView
                answers={pblRecordAnswers}
                detail={pblProjectDetail}
                onAnswerChange={(field, value) => setPblRecordAnswers((current) => ({ ...current, [field.id]: value }))}
                onSubmit={submitPblRecord}
                recordLabel={pblRecordLabel}
                setRecordLabel={setPblRecordLabel}
                submitting={submittingPblRecord}
              />
            </>
          ) : (
            <section className="project-empty-state" aria-label="暂无 PBL 项目">
              <div className="project-empty-icon">
                <NotebookTabs size={24} />
              </div>
              <div>
                <p>PBL 项目库</p>
                <h2>还没有项目实例</h2>
                <span>请在 agent 里使用 pbl-router；它会路由到 pbl-projects，并通过 MCP 创建项目。之后计划、记录表、证据和材料会集中显示在这里。</span>
              </div>
            </section>
          )}
        </section>
      ) : null}

      {view === "map" ? (
        <DevelopmentMapView
          anchorId={mapAnchorId}
          data={developmentMap}
          query={query}
          onAnchorChange={(nodeId) => {
            setMapAnchorId(nodeId);
          }}
        />
      ) : null}
      </section>
      {snapshotModal ? <SourceModal data={snapshotModal} onClose={() => setSnapshotModal(null)} /> : null}
    </main>
  );
}

function EmptyStateCard({ description, title }: { description: string; title: string }) {
  return (
    <section className="empty-state-card">
      <div className="empty-state-icon">
        <MessageCircle size={22} />
      </div>
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </section>
  );
}

function nodeDimensionLabel(node: DevelopmentMapNode) {
  return techTreeDomainLabels[node.domain] ?? node.domain.replace(/__+/g, " / ").replaceAll("_", " ");
}

type PblProjectTab = "plan" | "record" | "evidence";

function PblProjectDetailView({
  answers,
  detail,
  onAnswerChange,
  onSubmit,
  recordLabel,
  setRecordLabel,
  submitting
}: {
  answers: Record<string, unknown>;
  detail: PblProjectDetail | null;
  onAnswerChange: (field: RecordField, value: unknown) => void;
  onSubmit: (event: FormEvent) => void;
  recordLabel: string;
  setRecordLabel: (value: string) => void;
  submitting: boolean;
}) {
  const [activeTab, setActiveTab] = useState<PblProjectTab>("plan");

  useEffect(() => {
    setActiveTab("plan");
  }, [detail?.project.id]);

  if (!detail) {
    return (
      <section className="project-detail empty">
        <p>暂无 PBL 项目。可以先让 agent 通过 MCP 创建项目实例。</p>
      </section>
    );
  }

  const linkedInsights = detail.linked_insights?.filter(Boolean) ?? [];
  const detailTabs: Array<{ id: PblProjectTab; label: string; badge: number | string }> = [
    { id: "plan", label: "计划", badge: "MD" },
    { id: "record", label: "记录", badge: detail.record_schema.fields.length },
    { id: "evidence", label: "证据", badge: (detail.records?.length ?? 0) + linkedInsights.length }
  ];
  const activeTabLabel = detailTabs.find((tab) => tab.id === activeTab)?.label ?? "详情";

  return (
    <section className="project-detail" aria-label="PBL 项目详情">
      <header className="project-detail-head">
        <div>
          <h2>{detail.project.title}</h2>
          <div className="project-detail-tabs" role="tablist" aria-label="PBL 项目详情选项卡">
            {detailTabs.map((tab) => (
              <button
                type="button"
                className={activeTab === tab.id ? "active" : ""}
                id={`pbl-tab-${tab.id}`}
                key={tab.id}
                role="tab"
                aria-controls={`pbl-panel-${tab.id}`}
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
              >
                <span>{tab.label}</span>
                <b>{tab.badge}</b>
              </button>
            ))}
          </div>
        </div>
      </header>

      <section
        className="project-tab-panel"
        id={`pbl-panel-${activeTab}`}
        role="tabpanel"
        aria-label={activeTabLabel}
        aria-labelledby={`pbl-tab-${activeTab}`}
      >
        {activeTab === "plan" ? (
          <article className="project-plan">
            <h3>计划正文</h3>
            <MarkdownPlan markdown={detail.plan_markdown ?? ""} />
          </article>
        ) : null}

        {activeTab === "record" ? (
          <form className="record-form" onSubmit={onSubmit}>
            <h3>{detail.record_schema.title ?? "项目记录表"}</h3>
            <label>
              活动标签
              <input value={recordLabel} onChange={(event) => setRecordLabel(event.target.value)} placeholder="例如：第 1 次活动" />
            </label>
            {detail.record_schema.fields.map((field) => (
              <PblRecordField
                field={field}
                key={field.id}
                onChange={(value) => onAnswerChange(field, value)}
                value={answers[field.id]}
              />
            ))}
            <button type="submit" disabled={submitting}>
              <NotebookTabs size={16} />
              {submitting ? "提交中" : "提交记录"}
            </button>
          </form>
        ) : null}

        {activeTab === "evidence" ? (
          <div className="project-evidence" aria-label="PBL 项目证据">
            <div>
              <h3>最近记录</h3>
              {detail.records?.length ? (
                detail.records
                  .slice()
                  .reverse()
                  .map((record) => (
                    <article key={record.record_id}>
                      <strong>{record.session_label ?? `第 ${record.submission_index} 次记录`}</strong>
                      <span>{new Date(record.submitted_at).toLocaleString("zh-CN")}</span>
                      <p>{formatPblRecordAnswers(detail.record_schema, record.answers)}</p>
                    </article>
                  ))
              ) : (
                <p>还没有填写记录</p>
              )}
            </div>
            <div>
              <h3>关联洞察</h3>
              {linkedInsights.length ? (
                linkedInsights.map((insight) => (
                  <article key={insight!.id}>
                    <strong>{insight!.title}</strong>
                    <p>{insight!.evidence}</p>
                  </article>
                ))
              ) : (
                <p>还没有显式关联洞察</p>
              )}
            </div>
          </div>
        ) : null}
      </section>
    </section>
  );
}

function formatPblRecordAnswers(schema: RecordSchema, answers: Record<string, unknown>) {
  const labels = new Map(schema.fields.map((field) => [field.id, field.label]));
  return Object.entries(answers)
    .map(([key, value]) => `${labels.get(key) ?? key}：${Array.isArray(value) ? value.join("、") : String(value)}`)
    .join("；");
}

function MarkdownPlan({ markdown }: { markdown: string }) {
  const lines = markdown.split(/\r?\n/);
  const nodes: Array<{ type: "h1" | "h2" | "h3" | "p" | "blockquote" | "ul" | "ol"; text?: string; items?: string[] }> = [];
  let pendingParagraph: string[] = [];
  let pendingList: string[] = [];
  let pendingListType: "ul" | "ol" | null = null;

  function flushParagraph() {
    if (!pendingParagraph.length) return;
    nodes.push({ type: "p", text: pendingParagraph.join(" ") });
    pendingParagraph = [];
  }

  function flushList() {
    if (!pendingList.length) return;
    nodes.push({ type: pendingListType ?? "ul", items: pendingList });
    pendingList = [];
    pendingListType = null;
  }

  function pushListItem(type: "ul" | "ol", item: string) {
    flushParagraph();
    if (pendingListType && pendingListType !== type) flushList();
    pendingListType = type;
    pendingList.push(item);
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    if (line.startsWith("# ")) {
      flushParagraph();
      flushList();
      nodes.push({ type: "h1", text: line.replace(/^#\s+/, "") });
      continue;
    }
    if (line.startsWith("## ")) {
      flushParagraph();
      flushList();
      nodes.push({ type: "h2", text: line.replace(/^##\s+/, "") });
      continue;
    }
    if (line.startsWith("### ")) {
      flushParagraph();
      flushList();
      nodes.push({ type: "h3", text: line.replace(/^###\s+/, "") });
      continue;
    }
    if (line.startsWith(">")) {
      flushParagraph();
      flushList();
      nodes.push({ type: "blockquote", text: line.replace(/^>\s*/, "") });
      continue;
    }
    if (line.startsWith("- ")) {
      pushListItem("ul", line.replace(/^-\s+/, ""));
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      pushListItem("ol", line.replace(/^\d+\.\s+/, ""));
      continue;
    }
    flushList();
    pendingParagraph.push(line);
  }
  flushParagraph();
  flushList();

  if (!nodes.length) return <p>暂无计划正文</p>;
  return (
    <div className="markdown-plan">
      {nodes.map((node, index) => {
        if (node.type === "h1") return <h1 key={index}>{renderMarkdownInline(node.text ?? "")}</h1>;
        if (node.type === "h2") return <h2 key={index}>{renderMarkdownInline(node.text ?? "")}</h2>;
        if (node.type === "h3") return <h3 key={index}>{renderMarkdownInline(node.text ?? "")}</h3>;
        if (node.type === "blockquote") return <blockquote key={index}>{renderMarkdownInline(node.text ?? "")}</blockquote>;
        if (node.type === "ul" || node.type === "ol") {
          const ListTag = node.type;
          return (
            <ListTag key={index}>
              {(node.items ?? []).map((item, itemIndex) => (
                <li key={`${itemIndex}-${item}`}>{renderMarkdownInline(item)}</li>
              ))}
            </ListTag>
          );
        }
        return <p key={index}>{renderMarkdownInline(node.text ?? "")}</p>;
      })}
    </div>
  );
}

function renderMarkdownInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

function PblRecordField({
  field,
  onChange,
  value
}: {
  field: RecordField;
  onChange: (value: unknown) => void;
  value: unknown;
}) {
  const help = field.ai_hint ? <small>{field.ai_hint}</small> : null;
  const label = (
    <span>
      {field.label}
      {field.required ? <b aria-hidden="true">必填</b> : null}
    </span>
  );

  if (field.type === "textarea") {
    return (
      <label className="record-field">
        {label}
        <textarea
          aria-label={field.label}
          required={field.required}
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
        />
        {help}
      </label>
    );
  }

  if (field.type === "number" || field.type === "scale") {
    return (
      <label className="record-field">
        {label}
        <input
          aria-label={field.label}
          max={field.max}
          min={field.min}
          required={field.required}
          type="number"
          value={typeof value === "number" ? String(value) : ""}
          onChange={(event) => onChange(event.target.value === "" ? undefined : Number(event.target.value))}
        />
        {help}
      </label>
    );
  }

  if (field.type === "select") {
    return (
      <label className="record-field">
        {label}
        <select
          aria-label={field.label}
          required={field.required}
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">未选择</option>
          {(field.options ?? []).map((option) => {
            const optionValue = typeof option === "string" ? option : option.value;
            const optionLabel = typeof option === "string" ? option : option.label ?? option.value;
            return (
              <option key={optionValue} value={optionValue}>
                {optionLabel}
              </option>
            );
          })}
        </select>
        {help}
      </label>
    );
  }

  if (field.type === "multiselect") {
    const selected = Array.isArray(value) ? value.map(String) : [];
    return (
      <fieldset className="record-field checkbox-group">
        <legend>{label}</legend>
        {(field.options ?? []).map((option) => {
          const optionValue = typeof option === "string" ? option : option.value;
          const optionLabel = typeof option === "string" ? option : option.label ?? option.value;
          return (
            <label key={optionValue}>
              <input
                checked={selected.includes(optionValue)}
                type="checkbox"
                onChange={(event: ChangeEvent<HTMLInputElement>) => {
                  onChange(event.target.checked ? [...selected, optionValue] : selected.filter((item) => item !== optionValue));
                }}
              />
              {optionLabel}
            </label>
          );
        })}
        {help}
      </fieldset>
    );
  }

  return (
    <label className="record-field">
      {label}
      <input
        aria-label={field.label}
        required={field.required}
        type={field.type === "date" ? "date" : "text"}
        value={typeof value === "string" ? value : ""}
        onChange={(event) => onChange(event.target.value)}
        placeholder={field.type === "image" || field.type === "file" ? "填写本地文件路径或素材说明" : undefined}
      />
      {help}
    </label>
  );
}

function nodeMatchesQuery(node: DevelopmentMapNode, query: string) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return [node.label, node.english, node.check_text, node.cluster, node.domain]
    .filter(Boolean)
    .some((value) => String(value).toLowerCase().includes(normalized));
}

function DevelopmentMapView({
  anchorId,
  data,
  onAnchorChange,
  query
}: {
  anchorId: string | null;
  data: DevelopmentMap | null;
  onAnchorChange: (nodeId: string) => void;
  query: string;
}) {
  const anchorCardRef = useRef<HTMLDivElement | null>(null);
  const transitionTimerRef = useRef<number | null>(null);
  const [transition, setTransition] = useState<MapTransitionState>(null);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
    };
  }, []);

  if (!data) {
    return (
      <section className="workspace development-map">
        <div className="entity-card">读取发展图谱…</div>
      </section>
    );
  }

  const nodesById = new Map(data.nodes.map((node) => [node.id, node]));
  const anchor = (anchorId ? nodesById.get(anchorId) : null) ?? data.nodes[0] ?? null;
  const predecessors = anchor
    ? data.edges
        .filter((edge) => edge.to_node_id === anchor.id)
        .flatMap((edge) => {
          const node = nodesById.get(edge.from_node_id);
          return node ? [{ node, edge }] : [];
        })
    : [];
  const successors = anchor
    ? data.edges
        .filter((edge) => edge.from_node_id === anchor.id)
        .flatMap((edge) => {
          const node = nodesById.get(edge.to_node_id);
          return node ? [{ node, edge }] : [];
        })
    : [];
  const visibleGroups = mapGroupOrder
    .map((status) => ({
      status,
      nodes: (data.groups[status] ?? [])
        .map((nodeId) => nodesById.get(nodeId))
        .filter((node): node is DevelopmentMapNode => Boolean(node))
        .filter((node) => nodeMatchesQuery(node, query))
    }))
    .filter((group) => group.nodes.length);

  function changeAnchorFromRelation(node: DevelopmentMapNode, event: MouseEvent<HTMLButtonElement>) {
    const target = anchorCardRef.current;
    if (!target) {
      onAnchorChange(node.id);
      return;
    }
    if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
    const from = event.currentTarget.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    setTransition({ node, from, to, phase: "ready" });
    window.requestAnimationFrame(() => setTransition({ node, from, to, phase: "run" }));
    transitionTimerRef.current = window.setTimeout(() => {
      onAnchorChange(node.id);
      setTransition(null);
    }, 520);
  }

  return (
    <section className="workspace development-map">
      <div className="map-summary" aria-label="发展图谱统计">
        <span>节点 {data.counts.nodes}</span>
        <span>边 {data.counts.edges}</span>
        <span>直接点亮 {data.counts.flags}</span>
        <span>洞察关联 {data.counts.insight_links}</span>
      </div>

      <div className="map-workbench">
        <section className="map-node-list" aria-label="发展图谱节点列表">
          {visibleGroups.length ? visibleGroups.map(({ status, nodes: groupNodes }) => {
            return (
              <section className="map-group" key={status}>
                <header>
                  <h2>{mapStatusLabels[status]}</h2>
                  <span>{groupNodes.length}</span>
                </header>
                <div className="map-group-list">
                  {groupNodes.map((node) => (
                    <button
                      type="button"
                      className={anchor?.id === node.id ? "map-node-row active" : "map-node-row"}
                      key={node.id}
                      onClick={() => onAnchorChange(node.id)}
                    >
                      <span>
                        <strong>{node.label}</strong>
                        <small>{nodeDimensionLabel(node)} · {node.cluster}</small>
                      </span>
                      <b>{node.insight_links.length}</b>
                    </button>
                  ))}
                </div>
              </section>
            );
          }) : (
            <div className="map-empty-state">
              <strong>还没有 agent 点亮的画像节点</strong>
              <p>发展图谱由 MCP 关联和 child flag 驱动。请让 agent 使用 pbl-router 路由到 pbl-tech-tree 或 pbl-so-operations；当前仍可在右侧浏览内置能力图谱的一跳前驱和后继。</p>
            </div>
          )}
        </section>

        <aside className={transition ? "map-detail transitioning" : "map-detail"} aria-label="发展图谱节点详情">
          {anchor ? (
            <div className="map-detail-content">
              <div className="map-detail-head">
                <span className={`map-status ${anchor.derived_status}`}>{mapStatusLabels[anchor.derived_status]}</span>
                <h2>{anchor.label}</h2>
                <p>{nodeDimensionLabel(anchor)} · {anchor.cluster}</p>
              </div>

              <div className="map-relation-grid">
                <RelationColumn
                  edgeLabel="前驱"
                  flow="incoming"
                  items={predecessors}
                  onAnchorChange={changeAnchorFromRelation}
                />
                <div className="relation-anchor" ref={anchorCardRef}>
                  <strong>{anchor.label}</strong>
                  <span>{anchor.check_text}</span>
                </div>
                <RelationColumn
                  edgeLabel="后继"
                  flow="outgoing"
                  items={successors}
                  onAnchorChange={changeAnchorFromRelation}
                />
              </div>

              <div className="map-detail-section">
                <h3>节点状态</h3>
                {anchor.flag_type ? (
                  <p>
                    {flagTypeLabels[anchor.flag_type]}
                    {anchor.direct_flag_updated_at ? ` · ${formatLogDate(anchor.direct_flag_updated_at)}` : ""}
                  </p>
                ) : (
                  <p>{mapStatusLabels[anchor.derived_status]}</p>
                )}
              </div>

              <div className="map-detail-section">
                <h3>关联洞察</h3>
                {anchor.insight_links.length ? (
                  <div className="map-insight-list">
                    {anchor.insight_links.map((link) => (
                      <article key={link.id}>
                        <DimensionChip dimension={link.insight.primary_dimension} />
                        <h4>{link.insight.title}</h4>
                        <p>{link.insight.evidence}</p>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p>暂无关联洞察</p>
                )}
              </div>
            </div>
          ) : (
            <p>暂无发展图谱节点</p>
          )}
          {transition ? <MapCardFlight transition={transition} /> : null}
        </aside>
      </div>
    </section>
  );
}

function RelationColumn({
  edgeLabel,
  flow,
  items,
  onAnchorChange
}: {
  edgeLabel: string;
  flow: "incoming" | "outgoing";
  items: Array<{ node: DevelopmentMapNode; edge: TechTreeEdge }>;
  onAnchorChange: (node: DevelopmentMapNode, event: MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <div className={`relation-column ${flow}`}>
      <h3>{edgeLabel}</h3>
      {items.length ? (
        items.map(({ node, edge }) => (
          <button type="button" key={edge.id} onClick={(event) => onAnchorChange(node, event)}>
            <strong>{node.label}</strong>
            <span>{nodeDimensionLabel(node)} · {edge.strength} · {mapStatusLabels[node.derived_status]}</span>
          </button>
        ))
      ) : (
        <p>无直接{edgeLabel}</p>
      )}
    </div>
  );
}

function MapCardFlight({ transition }: { transition: NonNullable<MapTransitionState> }) {
  const scaleX = transition.phase === "run" ? transition.to.width / transition.from.width : 1;
  const scaleY = transition.phase === "run" ? transition.to.height / transition.from.height : 1;
  const translateX = transition.phase === "run" ? transition.to.left - transition.from.left : 0;
  const translateY = transition.phase === "run" ? transition.to.top - transition.from.top : 0;
  return (
    <div
      className="map-card-flight"
      style={{
        left: transition.from.left,
        top: transition.from.top,
        width: transition.from.width,
        height: transition.from.height,
        transform: `translate(${translateX}px, ${translateY}px) scale(${scaleX}, ${scaleY})`
      }}
    >
      <div className="map-card-flight-copy">
        <strong>{transition.node.label}</strong>
        <span>{mapStatusLabels[transition.node.derived_status]} · {transition.node.cluster}</span>
      </div>
    </div>
  );
}

function DimensionChip({ dimension }: { dimension: Dimension }) {
  const Icon = dimensionIcons[dimension];
  return (
    <span className="dimension-chip" title={dimensionLabels[dimension]}>
      <Icon size={14} />
      {dimensionShortLabels[dimension]}
    </span>
  );
}

function DimensionNavButton({
  count,
  icon: Icon,
  isActive,
  label,
  onClick
}: {
  count: number;
  icon: LucideIcon;
  isActive: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button className={isActive ? "active" : ""} onClick={onClick}>
      <Icon size={14} />
      <span className="nav-label">{label}</span>
      <span className="nav-count">{count}</span>
    </button>
  );
}

function StatusSelect({
  disabled,
  onChange,
  statuses,
  value
}: {
  disabled?: boolean;
  onChange: (value: string) => void;
  statuses: readonly string[];
  value: string;
}) {
  return (
    <label className="status-select" data-status={value}>
      <select aria-label="状态" disabled={disabled} value={value} onChange={(event) => onChange(event.target.value)}>
        {statuses.map((status) => (
          <option key={status} value={status}>
            {statusLabels[status] ?? status}
          </option>
        ))}
      </select>
    </label>
  );
}

function SourceButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="source-button" onClick={onClick}>
      {label}
    </button>
  );
}

function SourceModal({ data, onClose }: { data: NonNullable<SnapshotModalState>; onClose: () => void }) {
  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <section className="source-modal" role="dialog" aria-modal="true" aria-labelledby="source-modal-title" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2 id="source-modal-title">{data.title}</h2>
          <button type="button" onClick={onClose} title="关闭">
            <X size={18} />
          </button>
        </header>
        <div className="source-list">
          {data.ids.map((id, index) => {
            const currentItem = data.current?.[index];
            const isDeleted = currentItem === null || Boolean(currentItem?.deleted_at);
            const body = snapshotBody(data.snapshots[index]);
            return (
              <article className="source-item" key={`${id}-${index}`}>
                <div className="source-item-head">
                  <strong>来源 {index + 1}</strong>
                  <span className={isDeleted ? "source-state deleted" : "source-state"}>
                    {isDeleted ? <CircleSlash size={13} /> : <CheckCircle2 size={13} />}
                    {isDeleted ? "当前来源已删除" : "当前来源可用"}
                  </span>
                </div>
                <h3>{snapshotTitle(data.snapshots[index])}</h3>
                {body ? <p>{body}</p> : null}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="readonly-field">
      <span>{label}</span>
      <p>{value}</p>
    </div>
  );
}
