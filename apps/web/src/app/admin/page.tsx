"use client";

import Link from "next/link";
import { AdminSidebar } from "../../components/admin/admin-sidebar";
import { DocumentsPanel } from "../../components/admin/documents-panel";
import { EvaluationPanel } from "../../components/admin/evaluation-panel";
import { HandoffsPanel } from "../../components/admin/handoffs-panel";
import { ObservabilityPanel } from "../../components/admin/observability-panel";
import { CostsPanel } from "../../components/admin/costs-panel";
import { OverviewPanel } from "../../components/admin/overview-panel";
import { adminTabs, costSections, evaluationSections, observabilitySections } from "../../components/admin/admin-types";
import { UsersPanel } from "../../components/admin/users-panel";
import { useAdminDashboard } from "../../components/admin/use-admin-dashboard";
import { BrandMark } from "../../components/site/brand-mark";

export default function AdminPage() {
  const dashboard = useAdminDashboard();
  const activeTab = adminTabs.find(({ key }) => key === dashboard.tab);
  const activeCostSection = costSections.find(({ key }) => key === dashboard.costSection);
  const activeEvaluationSection = evaluationSections.find(({ key }) => key === dashboard.evaluationSection);
  const activeObservabilitySection = observabilitySections.find(({ key }) => key === dashboard.observabilitySection);

  return (
    <div className="admin-wrap">
      <header className="admin-top">
        <Link className="brand admin-top-brand" href="/">
          <BrandMark />
          <b>云迹科技</b>
        </Link>
        <div className="admin-top-context">
          <span>云迹科技</span>
          <b>/ {activeTab?.label}{dashboard.tab === "costs" ? ` / ${activeCostSection?.label ?? ""}` : dashboard.tab === "evaluation" ? ` / ${activeEvaluationSection?.label ?? ""}` : dashboard.tab === "observability" ? ` / ${activeObservabilitySection?.label ?? ""}` : ""}</b>
        </div>
        <Link className="admin-top-official" href="/" target="_blank">
          查看官网 ↗
        </Link>
        <button className="admin-mobile-logout" onClick={() => void dashboard.logout()} type="button">
          退出登录
        </button>
      </header>
      <AdminSidebar
        onLogout={() => void dashboard.logout()}
        onTabChange={dashboard.setTab}
        costSection={dashboard.costSection}
        onCostSectionChange={dashboard.setCostSection}
        evaluationSection={dashboard.evaluationSection}
        onEvaluationSectionChange={dashboard.setEvaluationSection}
        observabilitySection={dashboard.observabilitySection}
        onObservabilitySectionChange={dashboard.setObservabilitySection}
        tab={dashboard.tab}
        user={dashboard.user}
      />
      <main className="admin-main">
        <div className="admin-content">
          {dashboard.notice && (
            <div className="notice-banner">
              {dashboard.notice}
              <button onClick={() => dashboard.setNotice("")} type="button">
                ×
              </button>
            </div>
          )}

          {dashboard.tab === "overview" && (
            <OverviewPanel
              docs={dashboard.docs}
              evaluation={dashboard.evaluation}
              onTabChange={dashboard.setTab}
              users={dashboard.users}
            />
          )}
          {dashboard.tab === "documents" && (
            <DocumentsPanel
              busy={dashboard.busy}
              documents={dashboard.docs}
              notice={dashboard.notice}
              uploadProgress={dashboard.uploadProgress}
              onDelete={(document) => void dashboard.removeDoc(document)}
              onBulkDelete={(documents) => dashboard.removeDocs(documents)}
              onActivateVersion={(document) => void dashboard.activateDocumentVersion(document)}
              onRetry={(document) => void dashboard.retryDocument(document)}
              onPreview={dashboard.getDocumentPreview}
              onClearNotice={() => dashboard.setNotice("")}
              onReload={() => void dashboard.load()}
              onReindex={() => void dashboard.reindex()}
              onUpload={dashboard.upload}
            />
          )}
          {dashboard.tab === "users" && (
            <UsersPanel
              busy={dashboard.busy}
              onChangeRole={(user, role) =>
                void dashboard.changeRole(user, role)
              }
              onCreate={dashboard.createUser}
              onToggle={(user) => void dashboard.toggleUser(user)}
              users={dashboard.users}
            />
          )}
          {dashboard.tab === "handoffs" && (
            <HandoffsPanel
              handoffs={dashboard.handoffs}
              onReload={() => void dashboard.load()}
              onResolve={(handoff) => void dashboard.resolveHandoff(handoff)}
            />
          )}
          {dashboard.tab === "observability" && (
            <ObservabilityPanel
              observability={dashboard.observability}
              section={dashboard.observabilitySection}
              onReload={() => void dashboard.load()}
              onGetTraceDetail={dashboard.getTraceDetail}
            />
          )}
          {dashboard.tab === "costs" && (
            <CostsPanel
              busy={dashboard.busy}
              costs={dashboard.costs}
              section={dashboard.costSection}
              onReload={() => void dashboard.load()}
              onSavePricing={dashboard.savePricing}
            />
          )}
          {dashboard.tab === "evaluation" && (
            <EvaluationPanel
              busy={dashboard.busy}
              evaluation={dashboard.evaluation}
              activeRun={dashboard.evaluationRunView}
              section={dashboard.evaluationSection}
              documents={dashboard.docs}
              onCreateCase={dashboard.createEvaluationCase}
              onDeleteCase={(id) => void dashboard.deleteEvaluationCase(id)}
              onRun={(version, mode) => void dashboard.runEval(version, mode)}
              onViewRun={(runId) => void dashboard.viewEvaluationRun(runId)}
              results={dashboard.evaluationResults}
            />
          )}
        </div>
      </main>
    </div>
  );
}
