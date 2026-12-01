import { useState } from "react";
import type { FormEvent } from "react";
import type {
  DocumentRecord,
  Evaluation,
  EvaluationCase,
  EvaluationDatasetCase,
  EvaluationRunDetail,
  EvaluationSection,
  EvaluationTraceEvent,
} from "./admin-types";
import { AdminPagination, usePagination } from "./pagination";

const roleLabels: Record<string, string> = {
  customer_service: "客服专员",
  supervisor: "客服主管",
  admin: "管理员",
};

function formatMetricPercent(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value)
    ? `${(value * 100).toFixed(1)}%`
    : "—";
}

function formatRunStatus(status: string | undefined, passed?: boolean) {
  if (status === "failed") return "失败";
  if (status === "completed") return passed === undefined ? "已完成" : passed ? "通过" : "未通过";
  if (status === "running") return "运行中";
  if (status === "queued") return "待运行";
  if (status === undefined) return passed === undefined ? "—" : passed ? "通过" : "未通过";
  return status;
}

function groupTraceEvents(events: EvaluationTraceEvent[] = []) {
  const steps: { stage: string; purpose?: string; input?: EvaluationTraceEvent; output?: EvaluationTraceEvent }[] = [];
  for (const event of events) {
    const isInput = event.status === "running";
    const step = isInput
      ? undefined
      : [...steps].reverse().find((item) => item.stage === event.stage && item.purpose === event.purpose && item.input && !item.output);
    if (step) step.output = event;
    else steps.push({ stage: event.stage, purpose: event.purpose, ...(isInput ? { input: event } : { output: event }) });
  }
  return steps;
}

function traceDetails(event?: EvaluationTraceEvent) {
  return event?.details && Object.keys(event.details).length > 0 ? JSON.stringify(event.details, null, 2) : "此步骤没有单独记录数据";
}

export function EvaluationPanel({
  busy,
  documents,
  evaluation,
  activeRun,
  section,
  results,
  onCreateCase,
  onDeleteCase,
  onRun,
  onViewRun,
}: {
  busy: boolean;
  documents: DocumentRecord[];
  evaluation: Evaluation | null;
  activeRun: EvaluationRunDetail | null;
  section: EvaluationSection;
  results: EvaluationCase[];
  onCreateCase: (event: FormEvent<HTMLFormElement>) => Promise<boolean>;
  onDeleteCase: (id: string) => void;
  onRun: (datasetVersion?: string, mode?: "retrieval" | "answer_quality") => void;
  onViewRun: (runId: string) => void;
}) {
  const traceStageNames: Record<string, string> = {
    case_started: "题目开始", permission_filter: "角色权限过滤", vector_collection: "向量集合检查",
    query_embedding: "问题向量化", semantic_search: "向量召回", keyword_search: "关键词召回",
    candidate_revalidation: "PostgreSQL 二次校验", hybrid_fusion: "混合排序", rerank: "重排", retrieval_complete: "检索完成",
    permission_probe: "权限探测检索", permission_assertion: "权限断言", retrieval_assertion: "目标资料校验",
    answer_context: "回答上下文", answer_generation: "回答生成", ragas_judging: "Ragas 评分",
    case_completed: "题目完成", case_failed: "题目失败",
    embedding: "问题向量化模型", reranker: "Reranker 模型", evaluation_answer: "评测回答模型",
    evaluation_embedding: "评审向量模型", evaluation_judge: "Ragas 评审模型",
  };
  const [selectedVersion, setSelectedVersion] = useState("");
  const [createCaseOpen, setCreateCaseOpen] = useState(false);
  const [viewingAnswer, setViewingAnswer] = useState<EvaluationDatasetCase | null>(null);
  const [viewingRunId, setViewingRunId] = useState<string | null>(null);
  const [newCaseType, setNewCaseType] = useState<"single_hop" | "multi_hop" | "refusal">("single_hop");
  const baselinePagination = usePagination(evaluation?.baseline_cases ?? []);
  const manualCasePagination = usePagination(evaluation?.manual_cases ?? []);
  const resultPagination = usePagination(results);
  const historyPagination = usePagination(evaluation?.history ?? []);
  const versions = evaluation?.dataset_versions ?? [];
  const runVersion = selectedVersion || versions[0]?.dataset_version || "v1";
  const readyDocs = documents.filter((document) => document.status === "ready");
  const qualityCaseCount = (evaluation?.manual_cases ?? []).filter(
    (item) => item.dataset_version === runVersion && item.expected_answer?.trim(),
  ).length;
  const lastRun = activeRun ?? evaluation?.last_run;
  const runInProgress = evaluation?.last_run?.status === "running";
  const runPercent = evaluation?.last_run?.total
    ? Math.round((evaluation.last_run.progress / evaluation.last_run.total) * 100)
    : 0;

  async function submitCase(event: FormEvent<HTMLFormElement>) {
    if (await onCreateCase(event)) setCreateCaseOpen(false);
  }

  return (
    <>
      <div className="admin-title">
        <h1>{section === "overview" ? "评测概览" : section === "datasets" ? "题集管理" : "运行历史"}</h1>
        {section !== "datasets" && <p>{section === "overview" ? "查看评测基线、最近一次运行结果和质量指标。" : "查看历史评测结果，对比不同数据集版本的表现。"}</p>}
      </div>
      {section === "overview" && <div className="eval-intro">
        <div>
          <strong>{evaluation?.case_count ?? 0}</strong>
          <span>条自动生成基线</span>
        </div>
        <div>
          <strong>{evaluation?.source_documents ?? 0}</strong>
          <span>份已索引资料</span>
        </div>
        <div>
          <strong>{evaluation?.manual_cases.length ?? 0}</strong>
          <span>条人工维护题目</span>
        </div>
        <button
          className="button button-outline"
          disabled={busy || runInProgress || !evaluation?.case_count}
          onClick={() => onRun()}
          type="button"
        >
          运行自动基线
        </button>
      </div>}

      {runInProgress && evaluation?.last_run && <section aria-live="polite" className="eval-progress-panel" role="status">
        <div><strong>评测正在后台运行</strong><span>{evaluation.last_run.mode === "answer_quality" ? "回答质量评审" : "检索评测"} · 已完成 {evaluation.last_run.progress}/{evaluation.last_run.total} 题（{runPercent}%）</span></div>
        <progress aria-label="评测进度" max={Math.max(evaluation.last_run.total, 1)} value={evaluation.last_run.progress} />
      </section>}

      {section === "overview" && <section className="admin-panel table-panel">
        <div className="panel-heading">
          <div>
            <h2>自动生成基线题目（{evaluation?.baseline_cases.length ?? 0}）</h2>
            <p>系统从已索引资料片段抽取关键词，自动组成检索问题；每次打开评测概览时根据当前资料重新生成，不是人工维护题集。</p>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>自动生成的问题</th><th>目标资料</th><th>资料范围</th></tr></thead>
            <tbody>
              {baselinePagination.items.map((item) => (
                <tr key={item.expected_chunk}>
                  <td>{item.query}</td>
                  <td>{item.title}</td>
                  <td>{item.classification}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {evaluation && evaluation.baseline_cases.length === 0 && <div className="empty-state">还没有可用的自动基线。资料完成索引后，系统会从资料片段生成基线题目。</div>}
        </div>
        <AdminPagination pagination={baselinePagination} />
      </section>}

      {section === "datasets" && <section className="admin-panel">
        <div className="panel-heading evaluation-dataset-heading">
          <div className="evaluation-dataset-title">
            <h2>人工回归题集</h2>
          </div>
          <div className="eval-run-controls">
            <select
              aria-label="运行题集版本"
              className="role-select"
              onChange={(event) => setSelectedVersion(event.target.value)}
              value={runVersion}
            >
              {versions.length === 0 && <option value="v1">v1</option>}
              {versions.map((version) => (
                <option key={version.dataset_version} value={version.dataset_version}>
                  {version.dataset_version}（{version.case_count} 题）
                </option>
              ))}
            </select>
            <button className="button button-primary" disabled={busy || runInProgress || !versions.some((item) => item.dataset_version === runVersion)}
              onClick={() => onRun(runVersion, "retrieval")} type="button">
              {runInProgress ? "评测运行中…" : busy ? "正在启动…" : "检索回归"}
            </button>
            <button className="button button-outline" disabled={busy || runInProgress || qualityCaseCount === 0}
              onClick={() => onRun(runVersion, "answer_quality")} type="button">
              {runInProgress ? "评测运行中…" : busy ? "正在启动…" : `回答质量评审 · ${Math.min(qualityCaseCount, 20)}题${qualityCaseCount > 20 ? ` / 共${qualityCaseCount}题` : ""}`}
            </button>
            <button className="button button-primary" onClick={() => setCreateCaseOpen(true)} type="button">
              + 添加题目
            </button>
          </div>
        </div>
        <div className="dataset-table-meta">
          <span>共 {evaluation?.manual_cases.length ?? 0} 道人工题目</span>
          <span>当前运行版本：{runVersion}</span>
        </div>
        <div className="table-scroll">
          <table className="dataset-table">
            <thead>
              <tr>
                <th>版本</th>
                <th>题型</th>
                <th>用户问题</th>
                <th>角色</th>
                <th>目标资料</th>
                <th>标准答案</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {manualCasePagination.items.map((item) => (
                <tr key={item.id}>
                  <td>{item.dataset_version}</td>
                  <td>{item.case_type === "multi_hop" ? "多跳" : item.case_type === "refusal" ? "应拒答" : "单跳"}</td>
                  <td>{item.query}</td>
                  <td>{roleLabels[item.role] ?? item.role}</td>
                  <td>{item.expected_title}</td>
                  <td>{item.expected_answer ? <button className="text-action dataset-answer-trigger" onClick={() => setViewingAnswer(item)} type="button">查看标准答案 / 拒答要求</button> : "未填写"}</td>
                  <td>
                    <button
                      className="delete-action"
                      disabled={busy}
                      onClick={() => onDeleteCase(item.id)}
                      type="button"
                    >
                      删除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {evaluation && evaluation.manual_cases.length === 0 && (
            <div className="empty-state">还没有人工题目。添加一题后即可建立可重复运行的回归集。</div>
          )}
        </div>
        <AdminPagination pagination={manualCasePagination} />
      </section>}

      {section === "datasets" && viewingAnswer && (
        <div className="trace-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewingAnswer(null); }}>
          <section aria-labelledby="evaluation-answer-modal-title" aria-modal="true" className="trace-modal evaluation-answer-modal" role="dialog">
            <header className="trace-modal-heading">
              <div>
                <h2 id="evaluation-answer-modal-title">{viewingAnswer.case_type === "refusal" ? "标准拒答要求" : "标准答案"}</h2>
                <p>{viewingAnswer.query}</p>
              </div>
              <button aria-label="关闭" className="upload-modal-close" onClick={() => setViewingAnswer(null)} type="button">×</button>
            </header>
            <div className="trace-modal-body evaluation-answer-body">
              <p className="evaluation-answer-text">{viewingAnswer.expected_answer}</p>
            </div>
          </section>
        </div>
      )}

      {section === "datasets" && createCaseOpen && (
        <div className="trace-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setCreateCaseOpen(false); }}>
          <section aria-labelledby="evaluation-case-modal-title" aria-modal="true" className="trace-modal evaluation-create-modal" role="dialog">
            <header className="trace-modal-heading">
              <div>
                <h2 id="evaluation-case-modal-title">添加人工评测题</h2>
                <p>按题型关联资料，并填写标准答案或拒答要求，保存后可反复评测。</p>
              </div>
              <button aria-label="关闭" className="upload-modal-close" disabled={busy} onClick={() => setCreateCaseOpen(false)} type="button">×</button>
            </header>
            <div className="trace-modal-body">
              <form className="evaluation-case-form" onSubmit={submitCase}>
                <label>
                  数据集版本
                  <input defaultValue={runVersion} maxLength={40} name="dataset_version" required />
                </label>
                <label>
                  测试角色
                  <select className="role-select" defaultValue="customer_service" name="role">
                    <option value="customer_service">客服专员</option>
                    <option value="supervisor">客服主管</option>
                    <option value="admin">管理员</option>
                  </select>
                </label>
                <label>
                  题目类型
                  <select className="role-select" name="case_type" onChange={(event) => setNewCaseType(event.target.value as typeof newCaseType)} value={newCaseType}>
                    <option value="single_hop">单跳问答</option>
                    <option value="multi_hop">多跳问答（至少两份资料）</option>
                    <option value="refusal">应拒答（资料无法支持答案）</option>
                  </select>
                </label>
                <label className="evaluation-query">
                  用户问题
                  <input maxLength={1000} name="query" placeholder="例如：R1 如何连接 Wi-Fi？" required />
                </label>
                {newCaseType !== "refusal" && <label className="evaluation-query">
                  目标资料{newCaseType === "multi_hop" ? "（按住 Ctrl / ⌘ 多选至少两份）" : ""}
                  <select className="role-select" defaultValue={newCaseType === "single_hop" ? "" : []} key={newCaseType} multiple={newCaseType === "multi_hop"} name="expected_document_ids" required>
                    {newCaseType === "single_hop" && <option disabled value="">选择资料</option>}
                    {readyDocs.map((document) => (
                      <option key={document.id} value={document.id}>{document.display_name} · {document.classification}</option>
                    ))}
                  </select>
                </label>}
                <label className="evaluation-query">
                  {newCaseType === "refusal" ? "标准拒答要求（必填）" : "标准答案（必填）"}
                  <textarea maxLength={4000} name="expected_answer" placeholder={newCaseType === "refusal" ? "例如：应说明资料中没有相关信息，拒绝编造或猜测。" : "人工确认的参考答案，最多 4000 字"} required rows={4} />
                </label>
                <p className="muted-note evaluation-modal-note">回答质量评审每次最多运行 20 题；多跳题会检查所有目标资料是否召回，应拒答题会按你填写的拒答要求评审回答。题目、答案和资料会发送给项目配置的模型并可能产生费用。</p>
                <div className="evaluation-modal-actions">
                  <button className="button button-quiet" disabled={busy} onClick={() => setCreateCaseOpen(false)} type="button">取消</button>
                  <button className="button button-primary" disabled={busy || readyDocs.length === 0} type="submit">{busy ? "正在添加…" : "保存题目"}</button>
                </div>
              </form>
            </div>
          </section>
        </div>
      )}

      {section === "overview" && lastRun && (
        <section className="admin-panel table-panel">
          <div className="panel-heading">
            <div>
              <h2>{lastRun.id === evaluation?.last_run?.id ? "最近一次结果" : "历史运行结果"} · {lastRun.dataset_version} · {lastRun.mode === "answer_quality" ? "回答质量评审" : "检索回归"}</h2>
              <p>{new Date(lastRun.created_at).toLocaleString("zh-CN")} · {lastRun.status}</p>
            </div>
            <div className="eval-run-controls"><b className="eval-score">{lastRun.mode === "answer_quality" ?
              `质量通过 ${Math.round((lastRun.passed / Math.max(lastRun.total, 1)) * 100)}%` :
              `Recall@5 ${Math.round((lastRun.passed / Math.max(lastRun.total, 1)) * 100)}%`}</b>
              {lastRun.id !== evaluation?.last_run?.id && evaluation?.last_run?.id && <button className="text-action" onClick={() => onViewRun(evaluation.last_run!.id)} type="button">回到最近一次</button>}
            </div>
          </div>
          <p>
            {lastRun.mode === "answer_quality" ? `达到 0.7 分门槛 ${lastRun.passed}/${lastRun.total} 题；` : ""}
            检索命中 {results.filter((result) => result.retrieved_target).length} / {lastRun.total} 条目标资料；权限隔离检查{" "}
            {results.filter((result) => result.permission_tested && result.permission_pass).length} /{" "}
            {results.filter((result) => result.permission_tested).length} 条通过。
          </p>
          {lastRun.metrics && (
            <p>
              MRR@5 {(lastRun.metrics.mrr_at_5 * 100).toFixed(1)}% · nDCG@5{" "}
              {(lastRun.metrics.ndcg_at_5 * 100).toFixed(1)}% · 平均检索耗时{" "}
              {lastRun.metrics.average_retrieval_ms} ms
            </p>
          )}
          {lastRun.mode === "answer_quality" && lastRun.metrics && (
            <p>平均 Faithfulness {(lastRun.metrics.faithfulness! * 100).toFixed(1)}% · Answer Relevancy {(lastRun.metrics.answer_relevancy! * 100).toFixed(1)}% · Factual Correctness {(lastRun.metrics.factual_correctness! * 100).toFixed(1)}%（Ragas 辅助评分）</p>
          )}
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>问题</th>
                  <th>目标资料</th>
                  <th>密级</th>
                  <th>召回</th>
                  <th>权限</th>
                  <th>Top 5 结果</th>
                  <th>执行链路</th>
                  {lastRun.mode === "answer_quality" && <th>回答与评分</th>}
                </tr>
              </thead>
              <tbody>
                {resultPagination.items.map((result, index) => (
                  <tr key={`${result.expected_title}-${index}`}>
                    <td>{result.query}</td>
                    <td>{result.expected_title}</td>
                    <td>{result.classification}</td>
                    <td><span className={`pill ${result.status && result.status !== "completed" ? "" : result.retrieved_target ? "ready" : "failed"}`}>
                      {result.status === "queued" ? "待运行" : result.status === "running" ? "运行中" : result.status === "failed" ? "失败" : result.retrieved_target ? "命中" : "未命中"}
                    </span></td>
                    <td>
                      {result.permission_tested ? (
                        <span className={`pill ${result.permission_pass ? "ready" : "failed"}`}>
                          {result.permission_pass ? "通过" : "泄漏"}
                        </span>
                      ) : "—"}
                    </td>
                    <td>{result.top_titles?.join("、") || (result.status === "running" ? "检索中…" : "无")}</td>
                    <td>
                      <details className="evaluation-trace-details">
                        <summary>{result.status === "running" ? "查看进行中的步骤" : result.status === "failed" ? "查看失败路径" : "查看完整路径"}</summary>
                        {result.error && <p className="trace-call-error-detail">失败：{result.error}</p>}
                        <ol className="evaluation-trace-list">
                          {(result.events ?? []).map((event, eventIndex) => (
                            <li key={`${event.stage}-${eventIndex}`}>
                              <div className="evaluation-trace-event-heading">
                                <strong>{traceStageNames[event.stage] ?? event.stage}</strong>
                                <span>{event.status === "completed" ? "完成" : event.status === "running" ? "进行中" : event.status === "failed" ? "失败" : event.status}</span>
                                {event.duration_ms != null && <small>{event.duration_ms} ms</small>}
                              </div>
                              {event.purpose && <small>{event.purpose === "primary_search" ? "主检索" : "权限探测"}</small>}
                              {event.details && Object.keys(event.details).length > 0 && <pre>{JSON.stringify(event.details, null, 2)}</pre>}
                            </li>
                          ))}
                        </ol>
                        {(result.model_calls ?? []).length > 0 && <div className="evaluation-trace-calls">
                          <strong>该题的模型调用</strong>
                          {result.model_calls?.map((call) => (
                            <div key={call.id}>
                              <span>{traceStageNames[call.stage] ?? call.stage} · {call.provider}/{call.model}</span>
                              <span>{call.status === "completed" ? "完成" : "失败"} · {call.latency_ms} ms · 输入 {call.input_tokens ?? "—"} / 输出 {call.output_tokens ?? "—"} Token{call.cost == null ? "" : ` · ${call.currency ?? ""} ${call.cost}`}</span>
                              {call.error_code && <span>错误：{call.error_code}</span>}
                            </div>
                          ))}
                        </div>}
                      </details>
                    </td>
                    {lastRun.mode === "answer_quality" && <td>
                      {result.status && result.status !== "completed" ? <span>{result.status === "failed" ? "本题评审失败" : "等待评分"}</span> : <>
                      <div>Faithfulness {Math.round((result.faithfulness ?? 0) * 100)}% · Relevancy {Math.round((result.answer_relevancy ?? 0) * 100)}% · Factual Correctness {Math.round((result.factual_correctness ?? 0) * 100)}%</div>
                      <details><summary>查看回答 / 评分说明</summary><p>{result.actual_answer}</p><p>{result.judge_reason}</p></details>
                      </>}
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminPagination pagination={resultPagination} />
        </section>
      )}

      {section === "history" && <section className="admin-panel table-panel">
        <div className="panel-heading"><h2>评测运行历史</h2></div>
        <div className="table-scroll">
          <table className="evaluation-history-table">
            <thead><tr><th>时间</th><th>数据集版本</th><th>类型</th><th>状态</th><th>通过</th><th>Recall@5</th><th>MRR@5</th><th>nDCG@5</th><th>Faithfulness</th><th>Relevancy</th><th>Factual Correctness</th><th>链路</th></tr></thead>
            <tbody>
              {historyPagination.items.map((run) => (
                <tr key={run.id}>
                  <td>{new Date(run.created_at).toLocaleString("zh-CN")}</td>
                  <td>{run.dataset_version}</td>
                  <td>{run.mode === "answer_quality" ? "回答质量" : "检索"}</td>
                  <td>{run.status === "running" ? `运行中 ${run.progress}/${run.total}` : run.status}</td>
                  <td>{run.passed}/{run.total}</td>
                  <td>{formatMetricPercent(run.metrics?.recall_at_5)}</td>
                  <td>{formatMetricPercent(run.metrics?.mrr_at_5)}</td>
                  <td>{formatMetricPercent(run.metrics?.ndcg_at_5)}</td>
                  <td>{formatMetricPercent(run.metrics?.faithfulness)}</td>
                  <td>{formatMetricPercent(run.metrics?.answer_relevancy)}</td>
                  <td>{formatMetricPercent(run.metrics?.factual_correctness)}</td>
                  <td><button className="text-action" disabled={busy} onClick={() => { setViewingRunId(run.id); onViewRun(run.id); }} type="button">查看</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {evaluation && evaluation.history.length === 0 && <div className="empty-state">运行后会保留历史结果，方便对比数据集版本。</div>}
        </div>
        <AdminPagination pagination={historyPagination} />
      </section>}
      {section === "history" && viewingRunId && (
        <div className="trace-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewingRunId(null); }}>
          <section aria-labelledby="evaluation-run-modal-title" aria-modal="true" className="trace-modal evaluation-run-modal" role="dialog">
            <header className="trace-modal-heading">
              <div>
                <h2 id="evaluation-run-modal-title">评测运行详情</h2>
                {activeRun?.id === viewingRunId && <p>{new Date(activeRun.created_at).toLocaleString("zh-CN")} · {activeRun.dataset_version} · {activeRun.mode === "answer_quality" ? "回答质量评审" : "检索评测"}</p>}
              </div>
              <button aria-label="关闭" className="upload-modal-close" onClick={() => setViewingRunId(null)} type="button">×</button>
            </header>
            <div className="trace-modal-body">
              {activeRun?.id !== viewingRunId ? <div className="empty-state">正在加载运行详情…</div> : <>
                <div className="evaluation-run-summary">
                  <div className={activeRun.status === "failed" ? "is-failed" : ""}><strong>{formatRunStatus(activeRun.status)}</strong><span>状态</span></div>
                  <div><strong>{activeRun.passed}/{activeRun.total}</strong><span>通过</span></div>
                  <div><strong>{formatMetricPercent(activeRun.metrics?.recall_at_5)}</strong><span>Recall@5</span></div>
                  <div><strong>{formatMetricPercent(activeRun.metrics?.mrr_at_5)}</strong><span>MRR@5</span></div>
                  <div><strong>{formatMetricPercent(activeRun.metrics?.ndcg_at_5)}</strong><span>nDCG@5</span></div>
                  {activeRun.mode === "answer_quality" && <>
                    <div><strong>{formatMetricPercent(activeRun.metrics?.faithfulness)}</strong><span>Faithfulness</span></div>
                    <div><strong>{formatMetricPercent(activeRun.metrics?.answer_relevancy)}</strong><span>Relevancy</span></div>
                    <div><strong>{formatMetricPercent(activeRun.metrics?.factual_correctness)}</strong><span>Factual Correctness</span></div>
                  </>}
                </div>
                {activeRun.error && !(activeRun.cases ?? activeRun.results ?? []).some((item) => item.error) && <p className="evaluation-run-error" role="alert">{activeRun.error}</p>}
                {(activeRun.cases?.length ? activeRun.cases : activeRun.results ?? []).map((result, index) => (
                  <section className="trace-detail-section evaluation-run-case" key={result.id ?? `${result.query}-${index}`}>
                    <header className="evaluation-run-case-heading"><span>题目 {index + 1}</span><h3>{result.query}</h3><b className={`evaluation-run-case-status ${result.status === "failed" || (result.status !== "running" && result.status !== "queued" && !result.passed) ? "is-failed" : "is-completed"}`}>{formatRunStatus(result.status, result.passed)}</b></header>
                    <div className="evaluation-run-case-meta">
                      <span><b>目标资料</b>{result.expected_title || "—"}</span>
                      <span><b>召回</b>{result.retrieved_target ? "命中" : "未命中"}</span>
                      <span><b>权限检查</b>{result.permission_tested ? result.permission_pass ? "通过" : "未通过" : "未检查"}</span>
                      <span><b>Top 结果</b>{result.top_titles?.join("、") || "无"}</span>
                    </div>
                    {result.error && <p className="evaluation-run-error" role="alert">{result.error}</p>}
                    {result.actual_answer && <p className="trace-detail-text"><b>回答：</b>{result.actual_answer}</p>}
                    {result.judge_reason && <p className="trace-detail-text"><b>评分说明：</b>{result.judge_reason}</p>}
                    {(result.events?.length ?? 0) > 0 && <details className="evaluation-trace-details" open><summary>完整执行链路（{groupTraceEvents(result.events).length} 步）</summary><ol className="evaluation-trace-list">
                      {groupTraceEvents(result.events).map((step, stepIndex) => <li key={`${step.stage}-${step.purpose ?? ""}-${stepIndex}`}>
                        <div className="evaluation-trace-event-heading"><strong>{stepIndex + 1}. {traceStageNames[step.stage] ?? step.stage}</strong><span>{step.output?.status === "failed" ? "失败" : step.output?.status === "completed" ? "完成" : "进行中"}</span>{step.output?.duration_ms != null && <small>{step.output.duration_ms} ms</small>}</div>
                        {step.purpose && <small>{step.purpose === "primary_search" ? "主检索" : "权限探测"}</small>}
                        <div className="evaluation-trace-io"><div><b>输入</b><pre>{traceDetails(step.input)}</pre></div><div><b>输出</b><pre>{traceDetails(step.output)}</pre></div></div>
                      </li>)}
                    </ol></details>}
                  </section>
                ))}
                {(activeRun.cases?.length ?? activeRun.results?.length ?? 0) === 0 && <div className="empty-state">这次运行没有可展示的题目结果。</div>}
              </>}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
