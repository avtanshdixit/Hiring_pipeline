import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { StageBadge } from "../components/StageBadge";

export function DashboardPage({ onOpenOpeningCandidates }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const res = await apiRequest("/dashboard");
        setData(res);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <div className="page-loading">Loading dashboard metrics...</div>;
  if (error) return <div className="alert alert-error">{error}</div>;
  if (!data) return null;

  const { kpis, byStage, byOpening, weeklyApplications } = data;
  const maxStageCount = Math.max(1, ...byStage.map((s) => s.count));
  const maxWeeklyCount = Math.max(1, ...weeklyApplications.map((w) => w.count));

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Hiring Overview</h1>
          <p className="muted">
            Real-time pipeline health, weekly velocity, and stage distribution.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Open Positions</div>
          <div className="kpi-value">{kpis.openPositions}</div>
          <div className="kpi-sub">Active non-archived roles</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Active Applications</div>
          <div className="kpi-value">{kpis.activeApplications}</div>
          <div className="kpi-sub">In Applied → Offer stages</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Interviews This Week</div>
          <div className="kpi-value">{kpis.interviewsScheduledThisWeek}</div>
          <div className="kpi-sub">Scheduled Mon–Sun</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Hires This Month</div>
          <div className="kpi-value accent-green">{kpis.hiresThisMonth}</div>
          <div className="kpi-sub">Completed offers</div>
        </div>
      </div>

      {/* Two-column Charts */}
      <div className="charts-grid">
        <div className="card">
          <div className="card-header">
            <h3>Applications by Stage</h3>
            <span className="muted text-sm">All visible openings</span>
          </div>
          <div className="stage-bars">
            {byStage.map((item) => {
              const pct = Math.round((item.count / maxStageCount) * 100);
              return (
                <div key={item.stage} className="bar-row">
                  <div className="bar-label">
                    <StageBadge value={item.stage} />
                  </div>
                  <div className="bar-track">
                    <div
                      className={`bar-fill bar-${item.stage.toLowerCase()}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="bar-count">{item.count}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Weekly Applications (Last Quarter)</h3>
            <span className="muted text-sm">13-week intake trend</span>
          </div>
          <div className="weekly-chart">
            {weeklyApplications.map((w) => {
              const heightPct = Math.max(6, Math.round((w.count / maxWeeklyCount) * 100));
              return (
                <div key={w.weekStart} className="week-col" title={`${w.label}: ${w.count} applications`}>
                  <span className="week-num">{w.count > 0 ? w.count : ""}</span>
                  <div className="week-bar-wrap">
                    <div
                      className="week-bar"
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="week-label">{w.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Breakdown by Opening */}
      <div className="card">
        <div className="card-header">
          <h3>Pipeline Breakdown by Job Opening</h3>
          <span className="muted text-sm">Click a role to inspect its candidates</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Opening</th>
                <th>Department</th>
                <th>Status</th>
                <th>Active</th>
                <th>Applied</th>
                <th>Screening</th>
                <th>Interview</th>
                <th>Offer</th>
                <th>Hired</th>
                <th>Rejected</th>
              </tr>
            </thead>
            <tbody>
              {byOpening.length === 0 ? (
                <tr>
                  <td colSpan="10" className="empty-cell">
                    No active openings available.
                  </td>
                </tr>
              ) : (
                byOpening.map((op) => (
                  <tr
                    key={op.openingId}
                    className="clickable-row"
                    onClick={() => onOpenOpeningCandidates(op.openingId)}
                  >
                    <td className="font-medium">{op.title}</td>
                    <td>{op.department}</td>
                    <td>
                      <StageBadge value={op.status} />
                    </td>
                    <td className="font-semibold">{op.active}</td>
                    <td>{op.stages.Applied}</td>
                    <td>{op.stages.Screening}</td>
                    <td>{op.stages.Interview}</td>
                    <td>{op.stages.Offer}</td>
                    <td className="accent-green font-semibold">{op.stages.Hired}</td>
                    <td className="muted">{op.stages.Rejected}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}