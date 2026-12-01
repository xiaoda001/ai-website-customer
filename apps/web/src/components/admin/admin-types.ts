export type DocumentRecord = {
  id: string;
  title: string;
  display_name: string;
  filename: string;
  classification: string;
  status: string;
  stage: string;
  attempt_count: number;
  chunk_count: number;
  error?: string;
  created_at: string;
  source_created_at?: string | null;
  source_modified_at?: string | null;
  version_number: number;
  is_current: boolean;
};

export type DocumentClassification = "public" | "internal" | "confidential";

export type PendingDocumentUpload = {
  file: File;
  classification: DocumentClassification;
};

export type AdminUser = {
  id: string;
  username: string;
  display_name: string;
  role: string;
  role_label: string;
  active: boolean;
};

export type EvaluationCase = {
  id?: string;
  case_run_id?: string;
  dataset_version?: string;
  query: string;
  expected_title: string;
  expected_document_id?: string;
  expected_document_ids?: string[];
  case_type?: "single_hop" | "multi_hop" | "refusal";
  role?: string;
  classification: string;
  passed: boolean;
  retrieved_target?: boolean;
  permission_pass: boolean;
  permission_tested: boolean;
  target_rank?: number | null;
  latency_ms?: number;
  top_titles?: string[];
  status?: "queued" | "running" | "completed" | "failed";
  duration_ms?: number | null;
  events?: EvaluationTraceEvent[];
  model_calls?: EvaluationCaseModelCall[];
  error?: string | null;
  actual_answer?: string;
  faithfulness?: number;
  answer_relevancy?: number;
  factual_correctness?: number;
  judge_reason?: string;
};

export type EvaluationTraceEvent = {
  at?: string;
  stage: string;
  status: string;
  duration_ms?: number;
  purpose?: string;
  details?: Record<string, unknown>;
};

export type EvaluationCaseModelCall = {
  id: string;
  stage: string;
  provider: string;
  model: string;
  status: string;
  latency_ms: number;
  input_tokens: number | null;
  output_tokens: number | null;
  cost: number | null;
  currency: string | null;
  error_code?: string | null;
  created_at: string;
};

export type EvaluationHistory = {
  id: string;
  created_at: string;
  dataset_version: string;
  status: string;
  mode: string;
  total: number;
  passed: number;
  progress: number;
  error?: string | null;
  metrics?: {
    recall_at_5: number;
    mrr_at_5: number;
    ndcg_at_5: number;
    average_retrieval_ms: number;
    faithfulness?: number;
    answer_relevancy?: number;
    factual_correctness?: number;
  };
};

export type EvaluationRunDetail = EvaluationHistory & {
  cases: EvaluationCase[];
  results?: EvaluationCase[];
};

export type EvaluationDatasetCase = {
  id: string;
  dataset_version: string;
  query: string;
  role: string;
  expected_document_id?: string | null;
  expected_document_ids?: string[];
  expected_titles?: string[];
  case_type: "single_hop" | "multi_hop" | "refusal";
  expected_title: string;
  expected_answer?: string | null;
  classification: string;
  created_at: string;
};

export type EvaluationBaselineCase = {
  query: string;
  expected_chunk: string;
  document_id: string;
  classification: string;
  title: string;
};

export type Evaluation = {
  source_documents: number;
  source_chunks: number;
  case_count: number;
  baseline_cases: EvaluationBaselineCase[];
  manual_cases: EvaluationDatasetCase[];
  dataset_versions: { dataset_version: string; case_count: number }[];
  history: EvaluationHistory[];
  last_run?: {
    id: string;
    dataset_version: string;
    status: string;
    total: number;
    passed: number;
    progress: number;
    error?: string | null;
    mode: string;
    created_at: string;
    metrics?: {
      recall_at_5: number;
      mrr_at_5: number;
      ndcg_at_5: number;
      average_retrieval_ms: number;
      total_duration_ms: number;
      faithfulness?: number;
      answer_relevancy?: number;
      factual_correctness?: number;
    };
    results: EvaluationCase[];
  } | null;
};

export type Handoff = {
  id: string;
  name: string;
  contact: string;
  message: string;
  role_label: string;
  status: string;
  created_at: string;
};

export type RequestTrace = {
  id: string;
  created_at: string;
  role: string;
  model: string;
  query?: string | null;
  retrieval_count: number;
  retrieval_ms: number | null;
  planner_ms: number | null;
  generation_ms: number | null;
  first_token_ms: number | null;
  total_ms: number | null;
  tool_used: boolean;
  status: string;
  error_code?: string | null;
};

export type TraceDetail = {
  trace: RequestTrace & {
    request_id: string;
    details: {
      query?: string;
      answer?: string | null;
      answer_status?: "not_generated" | "generated" | "partial" | "failed";
      conversation_id?: string;
      intent_source?: "rule" | "model" | "fallback" | "context" | null;
      started_at?: string;
      finished_at?: string;
      intent_status?: "pending" | "completed" | "failed";
      classification_error_code?: string;
      workflow_error_type?: string;
      timeline?: { step: string; label: string; started_at: string; ended_at?: string; duration_ms?: number }[];
      intent_tasks?: { intent?: string; query?: string; page_key?: string }[];
      retrieval?: { query: string; results: { chunk_id: string; title: string; score: number; classification: string; excerpt: string }[] }[];
    };
  };
  model_calls: ModelCall[];
  cost_by_currency: Record<string, number>;
};

export type ModelCall = {
  id: string;
  request_id: string | null;
  evaluation_run_id?: string | null;
  environment: string;
  stage: string;
  provider: string;
  model: string;
  status: string;
  latency_ms: number;
  input_tokens: number | null;
  cached_input_tokens: number;
  output_tokens: number | null;
  total_tokens: number | null;
  usage_source: "provider" | "estimated" | "missing";
  cost: number | null;
  currency: string | null;
  error_code?: string | null;
  created_at: string;
};

export type Observability = {
  window_days: number;
  summary: {
    total_requests: number;
    completed_requests: number;
    failed_requests: number;
    refused_requests: number;
    tool_calls: number;
    tool_call_rate: number;
    avg_total_ms: number | null;
    p95_total_ms: number | null;
    avg_first_token_ms: number | null;
    avg_retrieval_ms: number | null;
    avg_generation_ms: number | null;
  };
  model_summary: {
    total_calls: number;
    completed_calls: number;
    failed_calls: number;
    input_tokens: number;
    cached_input_tokens: number;
    output_tokens: number;
    total_tokens: number;
    estimated_usage_calls: number;
    missing_usage_calls: number;
    priced_calls: number;
  };
  stages: { stage: string; calls: number; avg_latency_ms: number | null; input_tokens: number; cached_input_tokens: number; output_tokens: number; failures: number }[];
  recent: RequestTrace[];
  model_calls: ModelCall[];
};

export type CostsOverview = {
  window_days: number;
  summary: {
    total_calls: number;
    completed_calls: number;
    failed_calls: number;
    input_tokens: number;
    cached_input_tokens: number;
    output_tokens: number;
    total_tokens: number;
    estimated_usage_calls: number;
    missing_usage_calls: number;
    priced_calls: number;
  };
  totals: { environment: string; currency: string | null; cost: number | null; calls: number; unpriced_calls: number }[];
  stages: { environment: string; stage: string; currency: string | null; calls: number; cost: number | null; avg_latency_ms: number | null; input_tokens: number; cached_input_tokens: number; output_tokens: number }[];
  models: { environment: string; provider: string; model: string; currency: string | null; calls: number; cost: number | null; total_tokens: number }[];
  recent: ModelCall[];
  pricing: {
    id: string;
    provider: string;
    model: string;
    stage: string;
    input_price_per_million: number;
    cached_input_price_per_million: number | null;
    output_price_per_million: number;
    time_rates: {
      period_type: "idle" | "peak";
      start_time: string;
      end_time: string;
      cached_input_price_per_million: number;
      input_price_per_million: number;
      output_price_per_million: number;
    }[];
    concurrency_limit: number | null;
    currency: string;
    valid_from: string;
  }[];
};

export type AdminTab =
  | "overview"
  | "documents"
  | "users"
  | "handoffs"
  | "evaluation"
  | "observability"
  | "costs";

export type CostSection = "summary" | "pricing" | "calls";
export type EvaluationSection = "overview" | "datasets" | "history";
export type ObservabilitySection = "overview" | "requests" | "stages" | "calls";

export const costSections: { key: CostSection; label: string }[] = [
  { key: "summary", label: "费用汇总" },
  { key: "pricing", label: "模型价格" },
  { key: "calls", label: "调用明细" },
];

export const evaluationSections: { key: EvaluationSection; label: string }[] = [
  { key: "overview", label: "评测概览" },
  { key: "datasets", label: "题集管理" },
  { key: "history", label: "运行历史" },
];

export const observabilitySections: { key: ObservabilitySection; label: string }[] = [
  { key: "overview", label: "观测总览" },
  { key: "requests", label: "提问记录" },
  { key: "stages", label: "模型阶段" },
  { key: "calls", label: "模型调用" },
];

export const adminRoleNames: Record<string, string> = {
  customer_service: "客服专员",
  supervisor: "客服主管",
  admin: "管理员",
};

export const adminTabs: { key: AdminTab; label: string; icon: string }[] = [
  { key: "overview", label: "总览", icon: "⌂" },
  { key: "documents", label: "知识资料", icon: "▤" },
  { key: "users", label: "员工账号", icon: "♙" },
  { key: "handoffs", label: "人工转接", icon: "↗" },
  { key: "evaluation", label: "检索评测", icon: "◷" },
  { key: "observability", label: "运行观测", icon: "◴" },
  { key: "costs", label: "成本统计", icon: "¥" },
];
