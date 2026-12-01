"use client";

import { useState, type FormEvent } from "react";
import type { CostsOverview, CostSection } from "./admin-types";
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
  "*": "全部阶段",
};

const pricingStages = [
  ["classifier", "意图识别"],
  ["embedding", "向量编码"],
  ["reranker", "结果重排"],
  ["chat_generation", "客服回答"],
  ["summary", "会话摘要"],
  ["evaluation_answer", "评测样本回答"],
  ["evaluation_judge", "评测评审"],
  ["evaluation_embedding", "评测向量编码"],
] as const;

const environmentNames: Record<string, string> = {
  production: "客服运行",
  evaluation: "离线评测",
};

function money(value: number | null | undefined, currency: string | null | undefined) {
  if (value == null || !currency) return "未计价";
  return `${currency} ${value.toFixed(6)}`;
}

function usageLabel(source: string) {
  if (source === "provider") return "供应商返回";
  if (source === "estimated") return "估算用量";
  return "用量缺失";
}

function pricingPeriodsLabel(rates: CostsOverview["pricing"][number]["time_rates"]) {
  if (!rates.length) return "基础单价";
  if (rates.some((rate) => !rate.period_type || !rate.start_time || !rate.end_time)) return "旧版时段价格（请重新配置）";
  return rates.map((rate) => `${rate.period_type === "idle" ? "空闲" : "高峰"} ${rate.start_time}–${rate.end_time}：缓存 ${rate.cached_input_price_per_million} · 输入 ${rate.input_price_per_million} · 输出 ${rate.output_price_per_million}`).join("；");
}

export function CostsPanel({
  busy,
  costs,
  section,
  onReload,
  onSavePricing,
}: {
  busy: boolean;
  costs: CostsOverview | null;
  section: CostSection;
  onReload: () => void;
  onSavePricing: (event: FormEvent<HTMLFormElement>) => Promise<boolean>;
}) {
  type TimeRateDraft = {
    period_type: "idle" | "peak";
    start_time: string;
    end_time: string;
    cached_input_price_per_million: string;
    input_price_per_million: string;
    output_price_per_million: string;
  };
  const [selectedStages, setSelectedStages] = useState<string[]>(["*"]);
  const [timeRates, setTimeRates] = useState<TimeRateDraft[]>([]);
  const [pricingMode, setPricingMode] = useState<"flat" | "timed">("timed");
  const [pricingOpen, setPricingOpen] = useState(false);
  const summary = costs?.summary;
  const priced = costs?.totals.filter((item) => item.cost != null) ?? [];
  const stagePagination = usePagination(costs?.stages ?? []);
  const pricingPagination = usePagination(costs?.pricing ?? []);
  const callPagination = usePagination(costs?.recent ?? []);
  function openPricingForm() {
    setSelectedStages(["*"]);
    setPricingMode("timed");
    setTimeRates([
      { period_type: "peak", start_time: "09:00", end_time: "12:00", cached_input_price_per_million: "", input_price_per_million: "", output_price_per_million: "" },
      { period_type: "peak", start_time: "14:00", end_time: "18:00", cached_input_price_per_million: "", input_price_per_million: "", output_price_per_million: "" },
    ]);
    setPricingOpen(true);
  }

  async function submitPricing(event: FormEvent<HTMLFormElement>) {
    if (await onSavePricing(event)) setPricingOpen(false);
  }
  const sectionCopy: Record<CostSection, { title: string; description: string }> = {
    summary: { title: "费用汇总", description: "按环境和调用阶段查看模型费用、Token 用量与耗时。" },
    pricing: { title: "模型价格", description: "按空闲和高峰时段维护缓存输入、普通输入、输出单价及并发限制。" },
    calls: { title: "调用明细", description: "逐条查看每次模型调用的用量来源、耗时和费用。" },
  };

  return (
    <>
      {section !== "pricing" && <div className="admin-title">
        <h1>{sectionCopy[section].title}</h1>
        <p>{sectionCopy[section].description}</p>
      </div>}

      {section === "summary" && <div>
        <div className="admin-stat-grid">
        <article><span>近 30 天模型调用</span><strong>{summary?.total_calls ?? 0}</strong><small>成功 {summary?.completed_calls ?? 0} · 失败 {summary?.failed_calls ?? 0}</small></article>
        <article><span>输入 Token</span><strong>{(summary?.input_tokens ?? 0).toLocaleString()}</strong><small>其中缓存 {(summary?.cached_input_tokens ?? 0).toLocaleString()}</small></article>
        <article><span>输出 Token</span><strong>{(summary?.output_tokens ?? 0).toLocaleString()}</strong><small>供应商返回或估算</small></article>
        <article><span>尚未计价的调用</span><strong>{summary?.total_calls ? summary.total_calls - summary.priced_calls : 0}</strong><small>缺单价或缺用量</small></article>
        </div>

        <section className="admin-panel">
        <div className="panel-heading">
          <div><h2>费用汇总</h2><p>线上客服与离线评测分开展示，币种不混算。</p></div>
          <button className="text-action" onClick={onReload} type="button">刷新 ↻</button>
        </div>
        <div className="cost-total-grid">
          {priced.map((item) => (
            <article key={`${item.environment}-${item.currency}`}>
              <span>{environmentNames[item.environment] ?? item.environment}</span>
              <strong>{money(item.cost, item.currency)}</strong>
              <small>{item.calls} 次调用 · {item.unpriced_calls} 次未计价</small>
            </article>
          ))}
          {priced.length === 0 && <div className="empty-state">还没有可计算的费用。配置供应商单价后，新调用会自动计价。</div>}
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>环境</th><th>调用阶段</th><th>币种</th><th>调用数</th><th>费用</th><th>平均耗时</th><th>输入 / 缓存 / 输出 Token</th></tr></thead>
            <tbody>
              {stagePagination.items.map((item, index) => (
                <tr key={`${item.environment}-${item.stage}-${item.currency}-${index}`}>
                  <td>{environmentNames[item.environment] ?? item.environment}</td>
                  <td>{stageNames[item.stage] ?? item.stage}</td>
                  <td>{item.currency ?? "未配置"}</td>
                  <td>{item.calls}</td>
                  <td>{money(item.cost, item.currency)}</td>
                  <td>{item.avg_latency_ms ?? "—"} ms</td>
                  <td>{item.input_tokens.toLocaleString()} / {item.cached_input_tokens.toLocaleString()} / {item.output_tokens.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <AdminPagination pagination={stagePagination} />
        </section>
      </div>}

      {section === "pricing" && <>
        <div className="admin-title admin-title-actions">
          <div><h1>模型价格</h1><p>维护供应商模型单价；新价格只影响之后的调用。</p></div>
          <button className="button button-primary" onClick={openPricingForm} type="button">添加模型价格</button>
        </div>
        <section className="admin-panel table-panel">
        <div className="panel-heading">
          <div><h2>模型价格表</h2><p>分时价格按北京时间的调用时间匹配；未配置分时价格时使用基础单价。</p></div>
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>供应商</th><th>模型</th><th>阶段</th><th>闲时/基础未缓存输入 / 百万 Token</th><th>闲时/基础缓存命中输入 / 百万 Token</th><th>闲时/基础输出 / 百万 Token</th><th>高峰时段价格</th><th>并发限制</th><th>币种</th><th>生效时间</th></tr></thead>
            <tbody>
              {pricingPagination.items.map((rate) => (
                <tr key={rate.id}>
                  <td>{rate.provider}</td><td>{rate.model}</td><td>{stageNames[rate.stage] ?? rate.stage}</td>
                  <td>{rate.input_price_per_million}</td>
                  <td>{rate.cached_input_price_per_million ?? "同普通输入价"}</td>
                  <td>{rate.output_price_per_million}</td>
                  <td>{pricingPeriodsLabel(rate.time_rates)}</td>
                  <td>{rate.concurrency_limit ?? "—"}</td>
                  <td>{rate.currency}</td>
                  <td>{new Date(rate.valid_from).toLocaleString("zh-CN")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {costs && costs.pricing.length === 0 && <div className="empty-state">尚未配置单价。系统会继续记录用量，但不会显示虚构费用。</div>}
        </div>
        <AdminPagination pagination={pricingPagination} />
        </section>

        {pricingOpen && <div className="trace-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setPricingOpen(false); }}>
          <section aria-labelledby="pricing-modal-title" aria-modal="true" className="trace-modal pricing-modal" role="dialog">
            <header className="trace-modal-heading">
              <div><h2 id="pricing-modal-title">添加模型价格</h2><p>按模型文档填写人民币或美元价格，分时价格可以设置多个时段。</p></div>
              <button aria-label="关闭" className="upload-modal-close" disabled={busy} onClick={() => setPricingOpen(false)} type="button">×</button>
            </header>
            <div className="trace-modal-body">
              <form className="pricing-form" onReset={() => { setSelectedStages(["*"]); setTimeRates([]); setPricingMode("timed"); }} onSubmit={submitPricing}>
                <label>供应商域名<input name="provider" placeholder="例如 api.deepseek.com" required /></label>
                <label>模型 ID<input name="model" placeholder="例如 deepseek-chat" required /></label>
                <fieldset className="pricing-stages">
                  <legend>调用阶段（可多选）</legend>
                  <div className="pricing-stage-options">
                    <label><input checked={selectedStages.includes("*")} name="stage" onChange={(event) => setSelectedStages(event.target.checked ? ["*"] : [])} type="checkbox" value="*" />全部阶段</label>
                    {pricingStages.map(([value, title]) => (
                      <label key={value}><input checked={selectedStages.includes(value)} name="stage" onChange={(event) => setSelectedStages((current) => event.target.checked ? [...current.filter((stage) => stage !== "*"), value] : current.filter((stage) => stage !== value))} type="checkbox" value={value} />{title}</label>
                    ))}
                  </div>
                  <small>至少选择一个阶段；选择“全部阶段”时会自动取消其他选择。</small>
                </fieldset>
                <label>币种<select defaultValue="CNY" name="currency"><option value="CNY">人民币（CNY）</option><option value="USD">美元（USD）</option></select></label>
                <label>并发限制（可选）<input min="1" name="concurrency_limit" placeholder="只记录上限" step="1" type="number" /></label>
                <fieldset className="pricing-mode-select">
                  <legend>计价方式</legend>
                  <label><input checked={pricingMode === "timed"} name="pricing_mode" onChange={() => setPricingMode("timed")} type="radio" />按空闲 / 高峰时段</label>
                  <label><input checked={pricingMode === "flat"} name="pricing_mode" onChange={() => setPricingMode("flat")} type="radio" />固定单价</label>
                </fieldset>
                <label>{pricingMode === "timed" ? "闲时未缓存输入 / 百万 Token" : "未缓存输入 / 百万 Token"}<input min="0" name="input_price_per_million" required step="0.000001" type="number" /></label>
                <label>{pricingMode === "timed" ? "闲时缓存命中输入 / 百万 Token" : "缓存命中输入 / 百万 Token"}<input min="0" name="cached_input_price_per_million" required step="0.000001" type="number" /></label>
                <label>{pricingMode === "timed" ? "闲时输出 / 百万 Token" : "输出 / 百万 Token"}<input min="0" name="output_price_per_million" required step="0.000001" type="number" /></label>
                {pricingMode === "timed" && <>
                <fieldset className="pricing-time-rates">
                  <legend>高峰时段价格（北京时间）</legend>
                  <p>周一至周五 9:00–12:00、14:00–18:00按高峰价计费；其余时间、周末和法定节假日自动按上面的闲时价计费。节假日日历覆盖 2026–2027 年。</p>
                  {timeRates.map((rate, index) => (
                    <div className="pricing-time-rate-row" key={index}>
                      <span className="pricing-period-name">高峰时段 {index + 1}</span>
                      <label>开始<input aria-label={`第 ${index + 1} 段开始时间`} onChange={(event) => setTimeRates((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, start_time: event.target.value } : item))} required type="time" value={rate.start_time} /></label>
                      <label>结束<input aria-label={`第 ${index + 1} 段结束时间`} onChange={(event) => setTimeRates((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, end_time: event.target.value } : item))} required type="time" value={rate.end_time} /></label>
                      <label>缓存命中输入<input aria-label={`第 ${index + 1} 段缓存命中价格`} min="0" onChange={(event) => setTimeRates((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, cached_input_price_per_million: event.target.value } : item))} required step="0.000001" type="number" value={rate.cached_input_price_per_million} /></label>
                      <label>未命中输入<input aria-label={`第 ${index + 1} 段普通输入价格`} min="0" onChange={(event) => setTimeRates((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, input_price_per_million: event.target.value } : item))} required step="0.000001" type="number" value={rate.input_price_per_million} /></label>
                      <label>输出<input aria-label={`第 ${index + 1} 段输出价格`} min="0" onChange={(event) => setTimeRates((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, output_price_per_million: event.target.value } : item))} required step="0.000001" type="number" value={rate.output_price_per_million} /></label>
                      <button aria-label={`删除第 ${index + 1} 个时段`} className="text-action" onClick={() => setTimeRates((current) => current.filter((_, itemIndex) => itemIndex !== index))} type="button">删除</button>
                    </div>
                  ))}
                  <button className="text-action" onClick={() => setTimeRates((current) => [...current, { period_type: "peak", start_time: "", end_time: "", cached_input_price_per_million: "", input_price_per_million: "", output_price_per_million: "" }])} type="button">＋ 添加高峰时段</button>
                </fieldset>
                </>}
                <input name="time_rates" type="hidden" value={JSON.stringify((pricingMode === "timed" ? timeRates : []).map((rate) => ({
                  period_type: rate.period_type,
                  start_time: rate.start_time,
                  end_time: rate.end_time,
                  cached_input_price_per_million: Number(rate.cached_input_price_per_million),
                  input_price_per_million: Number(rate.input_price_per_million),
                  output_price_per_million: Number(rate.output_price_per_million),
                })))} />
                <div className="pricing-modal-actions">
                  <button className="button button-outline" disabled={busy} onClick={() => setPricingOpen(false)} type="button">取消</button>
                  <button className="button button-primary" disabled={busy || selectedStages.length === 0 || (pricingMode === "timed" && timeRates.length === 0)} type="submit">保存价格版本</button>
                </div>
              </form>
            </div>
          </section>
        </div>}
      </>}

      {section === "calls" && <section className="admin-panel table-panel">
        <div className="panel-heading"><div><h2>模型调用明细</h2><p>估算用量会明确标记；无单价或无 Token 数据时费用显示“未计价”。</p></div></div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>时间</th><th>环境 / 阶段</th><th>供应商 / 模型</th><th>状态</th><th>用量来源</th><th>输入 / 缓存 / 输出 Token</th><th>耗时</th><th>费用</th></tr></thead>
            <tbody>
              {callPagination.items.map((call) => (
                <tr key={call.id}>
                  <td>{new Date(call.created_at).toLocaleString("zh-CN")}</td>
                  <td>{environmentNames[call.environment] ?? call.environment} · {stageNames[call.stage] ?? call.stage}</td>
                  <td>{call.provider}<small>{call.model}</small></td>
                  <td><span className={`pill ${call.status === "completed" ? "ready" : "failed"}`}>{call.status === "completed" ? "完成" : "失败"}</span></td>
                  <td>{usageLabel(call.usage_source)}</td>
                  <td>{call.input_tokens?.toLocaleString() ?? "—"} / {call.cached_input_tokens.toLocaleString()} / {call.output_tokens?.toLocaleString() ?? "—"}</td>
                  <td>{call.latency_ms} ms</td>
                  <td>{money(call.cost, call.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {costs && costs.recent.length === 0 && <div className="empty-state">还没有模型调用记录。新调用会自动进入此列表。</div>}
        </div>
        <AdminPagination pagination={callPagination} />
      </section>}
    </>
  );
}
