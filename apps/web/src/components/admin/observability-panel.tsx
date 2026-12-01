"use client";

import { useState } from "react";
import type { ModelCall, Observability, ObservabilitySection, TraceDetail } from "./admin-types";
import { adminRoleNames } from "./admin-types";
import { AdminPagination, usePagination } from "./pagination";

const stageNames: Record<string, string> = {
  classifier: "意图识别",
  embedding: "向量编码",
  reranker: "结果重排",
  chat_generation: "客服回答",
  summary: "会话摘要",
  evaluation_answer: "评测样本回答",
  evaluation_judge: "评测评审",
  evaluation_embedding: "评测向量编码",
};

function usageSource(call: ModelCall) {
  if (call.usage_source === "provider") return "供应商返回";
  if (call.usage_source === "estimated") return "估算";
  return "缺失";
}

function modelCallErrorName(code?: string | null) {
  const names: Record<string, string> = {
    intent_http_400: "模型请求参数被拒绝（HTTP 400）",
    intent_http_401: "模型服务鉴权失败（HTTP 401）",
    intent_http_403: "模型服务拒绝访问（HTTP 403）",
    intent_http_404: "模型接口或模型名称不存在（HTTP 404）",
    intent_http_429: "模型服务限流或额度不足（HTTP 429）",
    intent_timeout: "模型请求超时",
    intent_connection_error: "无法连接模型服务",
    intent_provider_error: "模型服务返回异常",
    intent_model_unavailable: "模型请求失败；旧记录未保存具体原因",
  };
  return code ? names[code] ?? `错误代码：${code}` : "";
}

export function ObservabilityPanel({
  onReload,
  onGetTraceDetail,
  observability,
  section,
}: {
  onReload: () => void;
  onGetTraceDetail: (id: string) => Promise<TraceDetail>;
  observability: Observability | null;
  section: ObservabilitySection;
}) {
  const [selectedTrace, setSelectedTrace] = useState<TraceDetail | null>(null);
  const [loadingTrace, setLoadingTrace] = useState(false);
  const [traceError, setTraceError] = useState("");
  const summary = observability?.summary;
  const modelSummary = observability?.model_summary;
  const traces = observability?.recent ?? [];
  const calls = observability?.model_calls ?? [];
  const tracePagination = usePagination(traces);
  const callPagination = usePagination(calls);
  const stagePagination = usePagination(observability?.stages ?? []);

  async function openTrace(id: string) {
    setLoadingTrace(true);
    setTraceError("");
    setSelectedTrace(null);
    try {
      setSelectedTrace(await onGetTraceDetail(id));
    } catch (error) {
      setTraceError(error instanceof Error ? error.message : "加载链路详情失败");
    } finally {
      setLoadingTrace(false);
    }
  }

  return (
    <>
      <div className="admin-title">
        <h1>{section === "overview" ? "观测总览" : section === "requests" ? "提问记录" : section === "stages" ? "模型阶段" : "模型调用"}</h1>
        <p>{section === "overview" ? "快速查看客服请求和模型运行情况。" : section === "requests" ? "查看每条用户提问及其处理时间线。请求内容保留 7 天。" : section === "stages" ? "按处理阶段查看模型调用量、失败次数和 Token 用量。" : "逐条查看模型调用状态、用量来源、耗时与费用。成本记录保留 90 天。"}</p>
      </div>
      <div className="panel-heading observability-heading">
        <span>近 {observability?.window_days ?? 1} 天</span>
        <button className="text-action" onClick={onReload} type="button">刷新 ↻</button>
      </div>
      {section === "overview" && <div className="admin-stat-grid observability-stat-grid">
        <article><span>客服请求</span><strong>{summary?.total_requests ?? 0}</strong><small>完成 {summary?.completed_requests ?? 0} · 失败 {summary?.failed_requests ?? 0}</small></article>
        <article><span>模型调用</span><strong>{modelSummary?.total_calls ?? 0}</strong><small>完成 {modelSummary?.completed_calls ?? 0} · 失败 {modelSummary?.failed_calls ?? 0}</small></article>
        <article><span>输入 / 输出 Token</span><strong>{(modelSummary?.total_tokens ?? 0).toLocaleString()}</strong><small>输入 {(modelSummary?.input_tokens ?? 0).toLocaleString()} · 缓存 {(modelSummary?.cached_input_tokens ?? 0).toLocaleString()} · 输出 {(modelSummary?.output_tokens ?? 0).toLocaleString()}</small></article>
        <article><span>平均首 Token / P95</span><strong className="observability-stat-value">{summary?.avg_first_token_ms ?? "—"}<small> ms</small></strong><small>P95 总耗时 {summary?.p95_total_ms ?? "—"} ms</small></article>
      </div>}
      {section === "stages" && <section className="admin-panel">
        <div className="panel-heading"><div><h2>模型调用阶段</h2><p>失败、用量缺失和估算用量可以在成本统计中进一步追踪。</p></div></div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>阶段</th><th>调用数</th><th>失败</th><th>平均耗时</th><th>输入 / 缓存 / 输出 Token</th></tr></thead>
            <tbody>
              {stagePagination.items.map((stage) => (
                <tr key={stage.stage}>
                  <td>{stageNames[stage.stage] ?? stage.stage}</td><td>{stage.calls}</td>
                  <td>{stage.failures}</td><td>{stage.avg_latency_ms ?? "—"} ms</td>
                  <td>{stage.input_tokens.toLocaleString()} / {stage.cached_input_tokens.toLocaleString()} / {stage.output_tokens.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {observability && observability.stages.length === 0 && <div className="empty-state">还没有模型调用明细</div>}
        </div>
        <AdminPagination pagination={stagePagination} />
      </section>}

      {section === "requests" && <section className="admin-panel table-panel">
        <div className="panel-heading">
          <div><h2>最近客服请求</h2><p>选择一条请求查看当时记录的处理链路；这是历史回放，不会重新调用模型。</p></div>
        </div>
        <div className="trace-request-list">
          {tracePagination.items.map((trace) => (
            <article className="trace-request-card" key={trace.id}>
              <div className="trace-request-main">
                <div className="trace-request-question">{trace.query || "提问内容未记录（较早的请求可能没有保存原文）"}</div>
                <div className="trace-request-meta">
                  <time>{new Date(trace.created_at).toLocaleString("zh-CN")}</time>
                  <span>{adminRoleNames[trace.role] || "访客"}</span>
                  <span>{trace.model}</span>
                  <span className={`pill ${trace.status === "completed" || trace.status === "refused" ? "ready" : "failed"}`}>
                    {trace.status === "completed" ? "完成" : trace.status === "refused" ? "已回复" : "失败"}
                  </span>
                </div>
              </div>
              <div className="trace-request-stats">
                <span>意图识别 <b>{trace.planner_ms ?? "—"} ms</b></span>
                <span>检索 <b>{trace.retrieval_count} 条 · {trace.retrieval_ms ?? "—"} ms</b></span>
                <span>首 Token <b>{trace.first_token_ms ?? "—"} ms</b></span>
                <span>总耗时 <b>{trace.total_ms ?? "—"} ms</b></span>
              </div>
              <button className="text-action trace-request-open" onClick={() => void openTrace(trace.id)} type="button">查看处理时间线 →</button>
            </article>
          ))}
          {observability && traces.length === 0 && <div className="empty-state">还没有客服运行记录</div>}
        </div>
        <AdminPagination pagination={tracePagination} />
      </section>}

      {section === "requests" && (loadingTrace || traceError || selectedTrace) && (
        <div className="trace-modal-backdrop" onClick={() => { setSelectedTrace(null); setTraceError(""); }}>
          <section aria-label="请求链路详情" aria-modal="true" className="trace-modal" onClick={(event) => event.stopPropagation()} role="dialog">
            <div className="trace-modal-heading">
              <div><h2>请求处理时间线</h2><p>{selectedTrace ? new Date(selectedTrace.trace.details?.started_at ?? selectedTrace.trace.created_at).toLocaleString("zh-CN") : "正在读取请求记录"}</p></div>
              <button aria-label="关闭" className="upload-modal-close" onClick={() => { setSelectedTrace(null); setTraceError(""); }} type="button">×</button>
            </div>
            {loadingTrace && <div className="empty-state">正在读取链路详情…</div>}
            {traceError && <div className="trace-detail-error">{traceError}</div>}
            {selectedTrace && (() => {
              const { trace: item, model_calls: traceCalls, cost_by_currency: costByCurrency } = selectedTrace;
              const details = item.details ?? {};
              const intentNames: Record<string, string> = { knowledge_qa: "知识问答", smalltalk: "闲聊", navigate: "页面导航", handoff: "转人工", product_count: "产品统计", unclear: "意图不明确" };
              const intentSourceNames: Record<string, string> = { rule: "规则命中", model: "模型判断", fallback: "兜底判断", context: "上下文澄清" };
              const timeline = details.timeline ?? [];
              const timeFor = (step: string) => timeline.find((event) => event.step === step);
              const callsFor = (stages: string[]) => traceCalls.filter((call) => stages.includes(call.stage));
              const renderCalls = (stageCalls: ModelCall[]) => stageCalls.length > 0 && <div className="trace-timeline-calls">
                {stageCalls.map((call) => <article className="trace-timeline-call" key={call.id}>
                  <div className="trace-timeline-call-heading"><b>{stageNames[call.stage] ?? call.stage}</b><span className={call.status === "completed" ? "trace-call-ok" : "trace-call-failed"}>{call.status === "completed" ? "完成" : "失败"}</span></div>
                  <p>{call.provider} / {call.model}</p>
                  {call.error_code && <p className="trace-call-error-detail">诊断：{modelCallErrorName(call.error_code)}</p>}
                  <small>输入 {call.input_tokens?.toLocaleString() ?? "—"} · 缓存 {call.cached_input_tokens.toLocaleString()} · 输出 {call.output_tokens?.toLocaleString() ?? "—"} Token　·　{call.latency_ms} ms{call.cost == null ? "" : `　·　${call.currency ?? ""} ${call.cost}`}</small>
                </article>)}
              </div>;
              const renderStepMeta = (step: string, fallbackDuration: number | null) => {
                const event = timeFor(step);
                const start = event?.started_at;
                return <div className="trace-timeline-meta">
                  {start && <time>{new Date(start).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}</time>}
                  <span>{event?.duration_ms ?? fallbackDuration ?? "—"} ms</span>
                </div>;
              };
              const intentTasks = details.intent_tasks ?? [];
              const answerFallback = details.answer_status === "not_generated"
                ? "本次没有生成回答。"
                : details.answer_status === "partial"
                  ? "回答生成中断，未保存到完整回答。"
                  : details.answer_status === "failed"
                    ? "回答生成失败，未收到回答内容。"
                    : "记录中没有回答内容（可能是旧日志或详情不完整）。";
              const intentFallback = details.intent_status === "completed"
                ? "识别已完成，但没有保存可展示的任务项。"
                : "记录中没有意图识别结果（可能是旧日志或详情不完整）。";
              return <div className="trace-modal-body">
                <div className="trace-timeline-summary">
                  <span className={`pill ${item.status === "completed" || item.status === "refused" ? "ready" : "failed"}`}>{item.status === "completed" ? "已完成" : item.status === "refused" ? "已回复" : "失败"}</span>
                  <span>总耗时 <b>{item.total_ms ?? "—"} ms</b></span>
                  <span>首 Token <b>{item.first_token_ms ?? "—"} ms</b></span>
                  {Object.entries(costByCurrency).map(([currency, cost]) => <span key={currency}>总费用 <b>{currency} {cost.toFixed(8)}</b></span>)}
                  {!Object.keys(costByCurrency).length && <span>总费用 <b>未计价</b></span>}
                </div>
                {item.error_code && <p className="trace-call-error-detail">请求错误：{item.error_code}{details.workflow_error_type ? `（${details.workflow_error_type}）` : ""}</p>}
                <div className="trace-timeline">
                  <article className="trace-timeline-item">
                    <span className="trace-timeline-dot" />
                    <div className="trace-timeline-content"><div className="trace-timeline-title"><h3>收到问题</h3><time>{details.started_at ? new Date(details.started_at).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }) : new Date(item.created_at).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}</time></div>
                      <p className="trace-detail-text">{details.query || "记录中没有问题原文（可能是旧日志或详情不完整）。"}</p>
                    </div>
                  </article>
                  <article className="trace-timeline-item">
                    <span className="trace-timeline-dot" />
                    <div className="trace-timeline-content"><div className="trace-timeline-title"><h3>意图识别</h3>{details.intent_source && <span className="trace-intent-source">{intentSourceNames[details.intent_source] ?? details.intent_source}</span>}{renderStepMeta("classifying", item.planner_ms)}</div>
                      {details.intent_status === "failed" && <p className="trace-call-error-detail">意图识别失败，系统按“意图不明确”继续处理（{details.classification_error_code ?? "未记录错误代码"}）。</p>}
                      {intentTasks.length ? <div className="trace-timeline-task-list">{intentTasks.map((task, index) => <div className="trace-intent-row" key={`${task.intent}-${index}`}><b>{intentNames[task.intent ?? ""] ?? task.intent ?? "任务"}</b><span>{task.query || task.page_key || "沿用用户原问题"}</span></div>)}</div> : <p className="trace-muted">{intentFallback}</p>}
                      {renderCalls(callsFor(["classifier"]))}
                    </div>
                  </article>
                  {(details.retrieval?.length || item.retrieval_count || callsFor(["embedding", "reranker"]).length) ? <article className="trace-timeline-item">
                    <span className="trace-timeline-dot" />
                    <div className="trace-timeline-content"><div className="trace-timeline-title"><h3>知识检索</h3>{renderStepMeta("retrieval", item.retrieval_ms)}</div>
                      <p className="trace-muted">找到 {item.retrieval_count} 个资料片段</p>
                      {(details.retrieval ?? []).length > 0 && <details className="trace-timeline-details"><summary>查看检索词和资料（{details.retrieval!.length} 组）</summary>
                        {(details.retrieval ?? []).map((search, index) => <div className="trace-search-group" key={`${search.query}-${index}`}><b>检索词：{search.query}</b>
                          {search.results.length === 0 ? <p className="trace-muted">没有找到达到可信阈值的资料。</p> : search.results.map((result) => <article key={result.chunk_id}><div><strong>{result.title || "未命名资料"}</strong><small>相关度 {result.score} · {result.classification}</small></div><p>{result.excerpt}</p></article>)}
                        </div>)}
                      </details>}
                      {renderCalls(callsFor(["embedding", "reranker"]))}
                    </div>
                  </article> : null}
                  {traceCalls.some((call) => call.stage === "chat_generation") && <article className="trace-timeline-item">
                    <span className="trace-timeline-dot" />
                    <div className="trace-timeline-content"><div className="trace-timeline-title"><h3>生成回答</h3>{renderStepMeta("generation", item.generation_ms)}<span className="trace-first-token">首 Token {item.first_token_ms ?? "—"} ms</span></div>
                      {renderCalls(callsFor(["chat_generation"]))}
                    </div>
                  </article>}
                  <article className="trace-timeline-item trace-timeline-last">
                    <span className="trace-timeline-dot" />
                    <div className="trace-timeline-content"><div className="trace-timeline-title"><h3>回答完成</h3><time>{details.finished_at ? new Date(details.finished_at).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }) : "完成时间未记录"}</time></div>
                      <p className="trace-detail-text">{details.answer || answerFallback}</p>
                    </div>
                  </article>
                </div>
                <p className="trace-retention-note">请求内容和观测记录保留 7 天；模型调用与成本记录保留 90 天。</p>
              </div>;
            })()}
          </section>
        </div>
      )}

      {section === "calls" && <section className="admin-panel table-panel">
        <div className="panel-heading"><div><h2>最近模型调用</h2><p>用量来源分为供应商返回、估算和缺失。</p></div></div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>时间</th><th>环境</th><th>阶段</th><th>供应商 / 模型</th><th>状态</th><th>用量来源</th><th>Token</th><th>耗时</th></tr></thead>
            <tbody>
              {callPagination.items.map((call) => (
                <tr key={call.id}>
                  <td>{new Date(call.created_at).toLocaleString("zh-CN")}</td>
                  <td>{call.environment === "evaluation" ? "离线评测" : "在线请求"}</td>
                  <td>{stageNames[call.stage] ?? call.stage}</td><td>{call.provider}<small>{call.model}</small></td>
                  <td><span className={`pill ${call.status === "completed" ? "ready" : "failed"}`}>{call.status === "completed" ? "完成" : "失败"}</span></td>
                  <td>{usageSource(call)}</td>
                  <td>{call.input_tokens?.toLocaleString() ?? "—"} / {call.cached_input_tokens.toLocaleString()} / {call.output_tokens?.toLocaleString() ?? "—"}</td>
                  <td>{call.latency_ms} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
          {observability && calls.length === 0 && <div className="empty-state">当前时间范围内还没有模型调用</div>}
        </div>
        <AdminPagination pagination={callPagination} />
      </section>}
    </>
  );
}
