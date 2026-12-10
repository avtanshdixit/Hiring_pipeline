import { useEffect, useState, useCallback } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { StageBadge } from "../components/StageBadge";

export function StalledAlertsPage({ onSelectApplication }) {
  const { isRecruiter, refreshStalledCount } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAlerts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await apiRequest("/applications/stalled");
      setAlerts(data.applications || []);
      await refreshStalledCount();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [refreshStalledCount]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  async function handleDismiss(id) {
    try {
      await apiRequest(`/applications/${id}/dismiss-alert`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      await loadAlerts();
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Stalled Application Alerts</h1>
          <p className="muted">
            Candidates sitting in an active pipeline stage for more than 10 days
            without a stage change or dismissal.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="page-loading">Checking pipeline velocity...</div>
      ) : alerts.length === 0 ? (
        <div className="card empty-state">
          <h3>All Clear</h3>
          <p className="muted">
            No active applications have stalled beyond 10 days in their current
            stage.
          </p>
        </div>
      ) : (
        <div className="stack-md">
          {alerts.map((app) => (
            <div key={app._id} className="card alert-item-card">
              <div className="alert-item-main">
                <div className="title-row">
                  <h3>{app.candidateName}</h3>
                  <StageBadge value={app.stage} />
                  <span className="stalled-tag">
                    {app.daysInStage} days in {app.stage}
                  </span>
                </div>
                <p className="muted text-sm">
                  {app.email} • <strong>{app.openingId?.title}</strong> (
                  {app.openingId?.department}) • Entered stage on{" "}
                  {new Date(app.stageEnteredAt).toLocaleDateString()}
                </p>
              </div>

              <div className="header-actions">
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => onSelectApplication(app._id)}
                >
                  Open Candidate
                </button>
                {isRecruiter && (
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleDismiss(app._id)}
                  >
                    Dismiss Alert
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}