import { useState } from "react";
import { useAuth } from "../context/AuthContext";

export function Layout({ activeTab, onNavigate, children }) {
  const { user, logout, isRecruiter, stalledCount } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: "📊" },
    { id: "openings", label: "Job Openings", icon: "💼" },
    {
      id: "candidates",
      label: isRecruiter ? "All Candidates" : "My Interview Panel",
      icon: "👥",
    },
    {
      id: "stalled",
      label: "Stalled Alerts",
      icon: "⏰",
      badge: stalledCount > 0 ? stalledCount : null,
    },
  ];

  function handleSelect(id) {
    onNavigate(id);
    setMobileMenuOpen(false);
  }

  return (
    <div className="app-shell">
      <header className="mobile-topbar">
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label="Toggle Menu"
        >
          ☰
        </button>
        <span className="brand-title">TalentFlow ATS</span>
        <span className="role-pill">{user?.role}</span>
      </header>

      <aside className={`sidebar ${mobileMenuOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-logo">TF</div>
          <div>
            <div className="brand-title">TalentFlow</div>
            <div className="brand-sub">Hiring Pipeline</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${activeTab === item.id ? "active" : ""}`}
              onClick={() => handleSelect(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
              {item.badge !== null && item.badge !== undefined && (
                <span className="nav-badge">{item.badge}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-card">
            <div className="user-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>
            <div className="user-meta">
              <div className="user-name">{user?.name}</div>
              <div className="user-role-tag">
                {user?.role === "recruiter" ? "Recruiter" : "Interviewer"}
              </div>
            </div>
          </div>
          <button className="btn btn-secondary btn-full" onClick={logout}>
            Sign Out
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <main className="main-content">{children}</main>
    </div>
  );
}