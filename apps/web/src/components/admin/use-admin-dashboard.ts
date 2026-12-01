"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getApiUrl } from "../../lib/api-url";
import type {
  AdminTab,
  AdminUser,
  DocumentRecord,
  Evaluation,
  EvaluationCase,
  EvaluationRunDetail,
  CostsOverview,
  Handoff,
  Observability,
  PendingDocumentUpload,
  TraceDetail,
  CostSection,
  EvaluationSection,
  ObservabilitySection,
} from "./admin-types";

export function useAdminDashboard() {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [costSection, setCostSection] = useState<CostSection>("summary");
  const [evaluationSection, setEvaluationSection] = useState<EvaluationSection>("overview");
  const [observabilitySection, setObservabilitySection] = useState<ObservabilitySection>("overview");
  const [user, setUser] = useState<AdminUser | null>(null);
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [handoffs, setHandoffs] = useState<Handoff[]>([]);
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [evaluationResults, setEvaluationResults] = useState<EvaluationCase[]>(
    [],
  );
  const [evaluationRunView, setEvaluationRunView] = useState<EvaluationRunDetail | null>(null);
  const [observability, setObservability] = useState<Observability | null>(
    null,
  );
  const [costs, setCosts] = useState<CostsOverview | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [watchedDocumentIds, setWatchedDocumentIds] = useState<string[]>([]);
  const router = useRouter();

  const request = useCallback(
    async (path: string, init?: RequestInit) => {
      const response = await fetch(`${getApiUrl()}${path}`, {
        ...init,
        credentials: "include",
      });
      const data = await response.json().catch(() => ({}));

      if (response.status === 401) {
        router.replace("/login");
        throw new Error("请先登录");
      }
      if (!response.ok) throw new Error(data.detail || "请求失败");
      return data;
    },
    [router],
  );

  const load = useCallback(async () => {
    try {
      const me = await request("/api/auth/me");
      if (!me.user || me.user.role !== "admin") {
        router.replace("/login");
        return;
      }

      setUser(me.user);
      const [documents, staff, evaluationData, handoffData, observabilityData, costsData] =
        await Promise.all([
          request("/api/admin/documents"),
          request("/api/admin/users"),
          request("/api/admin/evaluations"),
          request("/api/admin/handoffs"),
          request("/api/admin/observability"),
          request("/api/admin/costs?days=30"),
        ]);
      const latestRun = evaluationData.last_run?.id
        ? await request(`/api/admin/evaluations/runs/${evaluationData.last_run.id}`).catch(() => null)
        : null;

      setDocs(documents.documents);
      setWatchedDocumentIds((current) => {
        const processingIds = documents.documents
          .filter((document: DocumentRecord) => document.status === "processing")
          .map((document: DocumentRecord) => document.id);
        return [...new Set([...current, ...processingIds])];
      });
      setUsers(staff.users);
      setEvaluation(evaluationData);
      setEvaluationRunView(latestRun ? latestRun as EvaluationRunDetail : null);
      setEvaluationResults(latestRun?.cases?.length ? latestRun.cases : evaluationData.last_run?.results ?? []);
      setHandoffs(handoffData.handoffs);
      setObservability(observabilityData);
      setCosts(costsData);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "加载失败");
    }
  }, [request, router]);

  // The effect starts API loading; state updates happen after its responses resolve.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    const runId = evaluation?.last_run?.id;
    if (!runId || evaluation?.last_run?.status !== "running") return;
    let stopped = false;
    let polling = false;
    const refreshRun = async () => {
      if (polling) return;
      polling = true;
      try {
        const run = await request(`/api/admin/evaluations/runs/${runId}`);
        if (stopped) return;
        setEvaluation((current) => current ? {
          ...current,
          last_run: run,
          history: current.history.map((item) => item.id === run.id ? { ...item, ...run } : item),
        } : current);
        setEvaluationRunView((current) => current?.id === run.id ? run as EvaluationRunDetail : current);
        setEvaluationResults(run.cases?.length ? run.cases : run.results ?? []);
        if (run.status === "completed") {
          setNotice(run.mode === "answer_quality"
            ? `回答质量评审完成：Faithfulness ${((run.metrics?.faithfulness ?? 0) * 100).toFixed(1)}%，Answer Relevancy ${((run.metrics?.answer_relevancy ?? 0) * 100).toFixed(1)}%`
            : `评测完成：${run.passed}/${run.total} 条检索命中，Recall@5 ${((run.metrics?.recall_at_5 ?? 0) * 100).toFixed(1)}%`);
        } else if (run.status === "failed") {
          setNotice(`评测失败：${run.error || "请查看模型调用观测记录"}`);
        }
      } catch (error) {
        if (!stopped) setNotice(error instanceof Error ? error.message : "读取评测进度失败");
      } finally {
        polling = false;
      }
    };
    const timer = window.setInterval(() => void refreshRun(), 1000);
    void refreshRun();
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [evaluation?.last_run?.id, evaluation?.last_run?.status, request]);

  useEffect(() => {
    if (watchedDocumentIds.length === 0) return;
    let stopped = false;
    let polling = false;
    const refresh = async () => {
      if (polling) return;
      polling = true;
      try {
        const result = await request("/api/admin/documents");
        if (stopped) return;
        setDocs(result.documents);
        const byId = new Map<string, DocumentRecord>(
          result.documents.map((document: DocumentRecord) => [document.id, document] as const),
        );
        const remaining = watchedDocumentIds.filter(
          (id) => byId.get(id)?.status === "processing",
        );
        if (remaining.length !== watchedDocumentIds.length) {
          if (remaining.length === 0) setNotice("后台处理已结束，请查看每份资料的状态");
          setWatchedDocumentIds(remaining);
        }
      } catch {
        // Keep polling after temporary network failures; job state is stored server-side.
      } finally {
        polling = false;
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 1000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [request, watchedDocumentIds]);

  async function upload(files: PendingDocumentUpload[]): Promise<number> {
    if (files.length === 0) {
      setNotice("请先选择资料文件");
      return 0;
    }

    setBusy(true);
    setNotice("");
    setUploadProgress({ current: 0, total: files.length });
    let submitted = 0;

    try {
      for (const [index, item] of files.entries()) {
        const { file, classification } = item;
        const title = file.name.slice(0, file.name.lastIndexOf("."));
        const params = new URLSearchParams({ title, classification });
        setNotice(
          "正在提交第 " + (index + 1) + "/" + files.length + " 份：" + file.name,
        );
        const result = await request("/api/admin/documents?" + params.toString(), {
          method: "POST",
          headers: {
            "X-Upload-Filename": encodeURIComponent(file.name),
            "X-Upload-Last-Modified": String(file.lastModified),
            "Content-Type": "application/octet-stream",
          },
          body: file,
        });
        setWatchedDocumentIds((current) =>
          current.includes(result.id) ? current : [...current, result.id],
        );
        submitted += 1;
        setUploadProgress({ current: submitted, total: files.length });
      }
      setNotice(files.length + " 份资料已提交后台处理");
    } catch (error) {
      const detail = error instanceof Error ? error.message : "上传失败";
      setNotice(
        submitted > 0
          ? detail +
              "；已提交 " +
              submitted +
              "/" +
              files.length +
              " 份，请检查列表后重试剩余文件。"
          : detail,
      );
    } finally {
      setBusy(false);
      setUploadProgress(null);
      void load();
    }
    return submitted;
  }

  async function reindex() {
    setBusy(true);
    setNotice("");
    try {
      let job = await request("/api/admin/documents/reindex", {
        method: "POST",
      });
      const jobId = job.job_id || job.id;
      if (!jobId) throw new Error("重建任务已提交，但没有收到任务编号");

      while (job.status === "queued" || job.status === "running") {
        const phase = job.status === "queued" ? "排队中" : "处理中";
        const current = job.current_document ? `，当前：${job.current_document}` : "";
        setNotice(
          `语义索引${phase}：${job.completed_documents}/${job.total_documents} 份资料，` +
            `${job.completed_chunks}/${job.total_chunks} 个片段${current}` +
            (job.last_error ? `（稍后重试：${job.last_error}）` : ""),
        );
        await new Promise((resolve) => window.setTimeout(resolve, 1500));
        job = await request(`/api/admin/documents/reindex/${jobId}`);
      }

      if (job.status === "completed") {
        setNotice(`语义索引重建完成：${job.completed_documents} 份资料，${job.completed_chunks} 个片段`);
      } else {
        setNotice(`语义索引重建失败：${job.last_error || "请查看服务端日志"}`);
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "索引重建失败");
    } finally {
      setBusy(false);
      void load();
    }
  }

  async function renameDocument(id: string, displayName: string) {
    const result = await request(`/api/admin/documents/${id}/display-name`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ display_name: displayName }),
    });
    setDocs((current) => current.map((document) =>
      document.id === id ? { ...document, display_name: result.display_name } : document,
    ));
    setNotice("显示名称已保存");
  }

  async function retryDocument(document: DocumentRecord) {
    setBusy(true);
    setNotice("正在提交重试任务：" + document.display_name);
    try {
      const result = await request(`/api/admin/documents/${document.id}/retry`, { method: "POST" });
      setWatchedDocumentIds((current) =>
        current.includes(result.id) ? current : [...current, result.id],
      );
      setNotice("资料重试任务已加入后台队列");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "重试失败");
    } finally {
      setBusy(false);
      void load();
    }
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setNotice("");

    try {
      await request("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: fields.get("username"),
          display_name: fields.get("display_name"),
          password: fields.get("password"),
          role: fields.get("role"),
        }),
      });
      setNotice("员工账号已创建");
      form.reset();
      await load();
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "创建失败");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function runEval(datasetVersion?: string, mode: "retrieval" | "answer_quality" = "retrieval") {
    setBusy(true);
    setNotice("");
    try {
      const run = await request("/api/admin/evaluations/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataset_version: datasetVersion || null, mode }),
      });
      setEvaluationResults([]);
      setNotice("评测已启动，正在后台运行；进度会自动更新");
      const startedAt = new Date().toISOString();
      setEvaluation((current) => current ? {
        ...current,
        last_run: {
          ...run,
          created_at: startedAt,
          passed: 0,
          results: [],
        },
        history: [
          {
            ...run,
            created_at: startedAt,
            passed: 0,
          },
          ...current.history.filter((item) => item.id !== run.id),
        ].slice(0, 20),
      } : current);
      setEvaluationRunView({
        ...run,
        created_at: startedAt,
        passed: 0,
        cases: [],
        results: [],
      } as EvaluationRunDetail);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "评测失败");
    } finally {
      setBusy(false);
    }
  }

  async function viewEvaluationRun(runId: string) {
    setBusy(true);
    try {
      const run = await request(`/api/admin/evaluations/runs/${runId}`);
      setEvaluationRunView(run as EvaluationRunDetail);
      setEvaluationResults(run.cases?.length ? run.cases : run.results ?? []);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "读取评测链路失败");
    } finally {
      setBusy(false);
    }
  }

  async function createEvaluationCase(event: FormEvent<HTMLFormElement>): Promise<boolean> {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setNotice("");
    try {
      await request("/api/admin/evaluations/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataset_version: fields.get("dataset_version"),
          query: fields.get("query"),
          role: fields.get("role"),
          expected_document_ids: fields.getAll("expected_document_ids"),
          case_type: fields.get("case_type"),
          expected_answer: fields.get("expected_answer") || null,
        }),
      });
      setNotice("评测题目已加入数据集");
      form.reset();
      await load();
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "添加评测题目失败");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function deleteEvaluationCase(id: string) {
    setBusy(true);
    try {
      await request(`/api/admin/evaluations/cases/${id}`, { method: "DELETE" });
      setNotice("评测题目已删除");
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "删除评测题目失败");
    } finally {
      setBusy(false);
    }
  }

  async function savePricing(event: FormEvent<HTMLFormElement>): Promise<boolean> {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const stages = fields.getAll("stage").map(String);
    setBusy(true);
    setNotice("");
    let saved = 0;
    try {
      for (const stage of stages) {
        await request("/api/admin/costs/pricing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: fields.get("provider"),
            model: fields.get("model"),
            stage,
            input_price_per_million: Number(fields.get("input_price_per_million")),
            cached_input_price_per_million: fields.get("cached_input_price_per_million") === ""
              ? null
              : Number(fields.get("cached_input_price_per_million")),
            output_price_per_million: Number(fields.get("output_price_per_million")),
            time_rates: JSON.parse(String(fields.get("time_rates") || "[]")),
            concurrency_limit: fields.get("concurrency_limit") ? Number(fields.get("concurrency_limit")) : null,
            currency: fields.get("currency"),
          }),
        });
        saved += 1;
      }
      setNotice(`单价已保存到 ${saved} 个调用阶段，新价格只影响之后的调用`);
      form.reset();
      await load();
      return true;
    } catch (error) {
      const detail = error instanceof Error ? error.message : "保存单价失败";
      setNotice(saved ? `已保存 ${saved}/${stages.length} 个阶段，其余未保存：${detail}` : detail);
      if (saved) await load();
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function removeDoc(document: DocumentRecord) {
    if (!confirm(`确定删除“${document.display_name}”及其索引吗？`)) return;

    try {
      await request(`/api/admin/documents/${document.id}`, {
        method: "DELETE",
      });
      setNotice("资料与索引已删除");
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "删除失败");
    }
  }

  async function removeDocs(documents: DocumentRecord[]) {
    let deleted = 0;
    const failed: string[] = [];
    for (const document of documents) {
      try {
        await request(`/api/admin/documents/${document.id}`, { method: "DELETE" });
        deleted += 1;
      } catch {
        failed.push(document.display_name);
      }
    }
    if (failed.length === 0) {
      setNotice(`已删除 ${deleted} 份资料及其索引`);
    } else {
      setNotice(`成功删除 ${deleted} 份；${failed.length} 份未删除：${failed.slice(0, 3).join("、")}${failed.length > 3 ? "等" : ""}`);
    }
    await load();
  }

  async function activateDocumentVersion(document: DocumentRecord) {
    if (!confirm(`将“${document.display_name}”第 ${document.version_number} 版设为当前版本？`)) return;
    try {
      await request(`/api/admin/documents/${document.id}/activate`, { method: "POST" });
      setNotice(`已将“${document.display_name}”切换为当前版本`);
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "版本切换失败");
    }
  }

  async function toggleUser(staff: AdminUser) {
    try {
      await request(
        `/api/admin/users/${staff.id}/active?active=${!staff.active}`,
        { method: "PUT" },
      );
      setNotice(staff.active ? "账号已停用" : "账号已启用");
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "更新失败");
    }
  }

  async function changeRole(staff: AdminUser, role: string) {
    try {
      await request(`/api/admin/users/${staff.id}/role?role=${role}`, {
        method: "PUT",
      });
      setNotice("账号角色已更新，请重新登录以应用新权限");
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "角色更新失败");
    }
  }

  async function resolveHandoff(handoff: Handoff) {
    const status = handoff.status === "pending" ? "resolved" : "pending";
    try {
      await request(`/api/admin/handoffs/${handoff.id}?status=${status}`, {
        method: "PUT",
      });
      setNotice(
        handoff.status === "pending" ? "已标记为处理完成" : "已重新设为待处理",
      );
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "更新失败");
    }
  }

  async function logout() {
    try {
      await request("/api/auth/logout", { method: "POST" });
      router.replace("/login");
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "退出登录失败，请重试");
    }
  }

  async function getTraceDetail(id: string): Promise<TraceDetail> {
    return request(`/api/admin/observability/traces/${id}`);
  }

  async function getDocumentPreview(id: string): Promise<{ content: string; truncated: boolean }> {
    return request(`/api/admin/documents/${id}/preview`);
  }

  return {
    busy,
    changeRole,
    createUser,
    createEvaluationCase,
    costs,
    costSection,
    deleteEvaluationCase,
    docs,
    evaluation,
    evaluationRunView,
    evaluationSection,
    evaluationResults,
    getTraceDetail,
    getDocumentPreview,
    handoffs,
    load,
    logout,
    notice,
    observability,
    observabilitySection,
    reindex,
    renameDocument,
    removeDoc,
    removeDocs,
    retryDocument,
    resolveHandoff,
    runEval,
    viewEvaluationRun,
    savePricing,
    setNotice,
    setCostSection,
    setEvaluationSection,
    setObservabilitySection,
    setTab,
    tab,
    toggleUser,
    upload,
    activateDocumentVersion,
    uploadProgress,
    user,
    users,
  };
}
