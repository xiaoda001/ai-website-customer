"use client";

import { useState } from "react";
import type { AdminTab, AdminUser, CostSection, EvaluationSection, ObservabilitySection } from "./admin-types";
import { adminTabs, costSections, evaluationSections, observabilitySections } from "./admin-types";

export function AdminSidebar({
  onLogout,
  onTabChange,
  costSection,
  onCostSectionChange,
  evaluationSection,
  onEvaluationSectionChange,
  observabilitySection,
  onObservabilitySectionChange,
  tab,
  user,
}: {
  onLogout: () => void;
  onTabChange: (tab: AdminTab) => void;
  costSection: CostSection;
  onCostSectionChange: (section: CostSection) => void;
  evaluationSection: EvaluationSection;
  onEvaluationSectionChange: (section: EvaluationSection) => void;
  observabilitySection: ObservabilitySection;
  onObservabilitySectionChange: (section: ObservabilitySection) => void;
  tab: AdminTab;
  user: AdminUser | null;
}) {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  return (
    <aside className="admin-sidebar">
      <div className="admin-side-label">管理工作台</div>
      {adminTabs.map(({ icon, key, label }) => key === "costs" ? (
        <div className="admin-nav-group" key={key}>
          <button
            aria-expanded={tab === "costs"}
            className={`admin-nav ${tab === key ? "active" : ""}`}
            onClick={() => onTabChange(key)}
            type="button"
          >
            <span>{icon}</span>
            {label}
            <span aria-hidden="true" className="admin-nav-chevron">›</span>
          </button>
          {tab === "costs" && (
            <div aria-label="成本统计子菜单" className="admin-subnav">
              {costSections.map((section) => (
                <button
                  aria-current={costSection === section.key ? "page" : undefined}
                  className={costSection === section.key ? "active" : ""}
                  key={section.key}
                  onClick={() => onCostSectionChange(section.key)}
                  type="button"
                >
                  {section.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : key === "evaluation" ? (
        <div className="admin-nav-group" key={key}>
          <button
            aria-expanded={tab === "evaluation"}
            className={`admin-nav ${tab === key ? "active" : ""}`}
            onClick={() => onTabChange(key)}
            type="button"
          >
            <span>{icon}</span>
            {label}
            <span aria-hidden="true" className="admin-nav-chevron">›</span>
          </button>
          {tab === "evaluation" && (
            <div aria-label="检索评测子菜单" className="admin-subnav">
              {evaluationSections.map((section) => (
                <button
                  aria-current={evaluationSection === section.key ? "page" : undefined}
                  className={evaluationSection === section.key ? "active" : ""}
                  key={section.key}
                  onClick={() => onEvaluationSectionChange(section.key)}
                  type="button"
                >
                  {section.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : key === "observability" ? (
        <div className="admin-nav-group" key={key}>
          <button
            aria-expanded={tab === "observability"}
            className={`admin-nav ${tab === key ? "active" : ""}`}
            onClick={() => onTabChange(key)}
            type="button"
          >
            <span>{icon}</span>
            {label}
            <span aria-hidden="true" className="admin-nav-chevron">›</span>
          </button>
          {tab === "observability" && (
            <div aria-label="运行观测子菜单" className="admin-subnav">
              {observabilitySections.map((section) => (
                <button
                  aria-current={observabilitySection === section.key ? "page" : undefined}
                  className={observabilitySection === section.key ? "active" : ""}
                  key={section.key}
                  onClick={() => onObservabilitySectionChange(section.key)}
                  type="button"
                >
                  {section.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <button
          className={`admin-nav ${tab === key ? "active" : ""}`}
          key={key}
          onClick={() => onTabChange(key)}
          type="button"
        >
          <span>{icon}</span>
          {label}
        </button>
      ))}
      <div className="admin-side-bottom">
        <button
          aria-expanded={accountMenuOpen}
          aria-haspopup="menu"
          className="admin-account-trigger"
          onClick={() => setAccountMenuOpen((open) => !open)}
          type="button"
        >
          <span className="admin-user-badge">
            {user?.display_name?.slice(0, 1) || "管"}
          </span>
          <span className="admin-account-label">
            <b>{user?.display_name || "管理员"}</b>
            <small>管理员</small>
          </span>
        </button>
        {accountMenuOpen && (
          <div className="admin-account-menu" role="menu">
            <button
              onClick={() => {
                setAccountMenuOpen(false);
                onLogout();
              }}
              role="menuitem"
              type="button"
            >
              退出登录
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
