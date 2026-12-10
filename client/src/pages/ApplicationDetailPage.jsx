import { useEffect, useState, useCallback } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { StageBadge } from "../components/StageBadge";

const STAGES = ["Applied", "Screening", "Interview", "Offer", "Hired"];

function getNextStageName(current) {
  const idx = STAGES.indexOf(current);
  if (idx === -1 || idx >= STAGES.length - 1) return null;
  return STAGES[idx + 1];
}

export function ApplicationDetailPage({ applicationId, onBack }) {
  const { isRecruiter, refreshStalledCount } = useAuth();
  const [app, setApp] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [interviewers, setInterviewers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMsg, setActionMsg] = useState("");

  // Feedback form
  const [feedbackComment, setFeedbackComment] = useState("");
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  // Panel selection state
  const [selectedPanelIds, setSelectedPanelIds] = useState([]);
  const [savingPanel, setSavingPanel] = useState(false);

  // Edit notes/interview modal
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    candidateName: "",
    email: "",
    notes: "",
    interviewScheduledAt: "",
  });

  const loadDetail = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const [appRes, timeRes] = await Promise.all([
        apiRequest(`/applications/${applicationId}`),
        apiRequest(`/applications/${applicationId}/timeline`),
      ]);
      const loadedApp = appRes.application;
      setApp(loadedApp);
      setTimeline(timeRes.timeline || []);
      setSelectedPanelIds(
        (loadedApp.assignedInterviewers || []).map((u) => u._id)
      );
      setEditForm({
        candidateName: loadedApp.candidateName,
        email: loadedApp.email,
        notes: loadedApp.notes || "",
        interviewScheduledAt: loadedApp.interviewScheduledAt
          ? new Date(loadedApp.interviewScheduledAt).toISOString().slice(0, 16)
          : "",
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    loadDetail();
    if (isRecruiter) {
      apiRequest("/auth/users?role=interviewer")
        .then((res) => setInterviewers(res.users || []))
        .catch(() => {});
    }
  }, [loadDetail, isRecruiter]);

  async function runStageEndpoint(endpoint, body = {}) {
    try {
      setActionMsg("");
      await apiRequest(`/applications/${applicationId}/${endpoint}`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      await loadDetail();
      await refreshStalledCount();
    } catch (err) {
      setActionMsg(err.message);
    }
  }

  async function handleReject() {
    const reason = window.prompt("Optional reason for rejecting this candidate:");
    if (reason === null) return;
    await runStageEndpoint("reject", { reason: reason.trim() });
  }

  async function handleReinstate() {
    const reason = window.prompt("Optional note for reinstating this candidate:");
    if (reason === null) return;
    await runStageEndpoint("reinstate", { reason: reason.trim() });
  }

  async function handleSavePanel() {
    setSavingPanel(true);
    try {
      await apiRequest(`/applications/${applicationId}/panel`, {
        method: "PUT",
        body: JSON.stringify({ interviewerIds: selectedPanelIds }),
      });
      await loadDetail();
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingPanel(false);
    }
  }

  function togglePanelMember(userId) {
    setSelectedPanelIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    );
  }

  async function handleFeedbackSubmit(e) {
    e.preventDefault();
    if (!feedbackComment.trim()) return;
    setSubmittingFeedback(true);
    try {
      await apiRequest(`/applications/${applicationId}/feedback`, {
        method: "POST",
        body: JSON.stringify({ comment: feedbackComment.trim() }),
      });
      setFeedbackComment("");
      await loadDetail();
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmittingFeedback(false);
    }
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    try {
      await apiRequest(`/applications/${applicationId}`, {
        method: "PATCH",
        body: JSON.stringify({
          ...editForm,
          interviewScheduledAt: editForm.interviewScheduledAt || null,
        }),
      });
      setEditing(false);
      await loadDetail();
    } catch (err) {
      alert(err.message);
    }
  }

  if (loading) return <div className="page-loading">Loading candidate profile...</div>;
  if (error) {
    return (
      <div className="page-container">
        <button className="btn btn-secondary btn-sm" onClick={onBack}>
          ← Back
        </button>
        <div className="alert alert-error" style={{ marginTop: "1rem" }}>
          {error}
        </div>
      </div>
    );
  }
  if (!app) return null;

  const nextStage = getNextStageName(app.stage);
  const currentIdx = STAGES.indexOf(app.stage);
  const daysInStage = Math.floor(
    (Date.now() - new Date(app.stageEnteredAt).getTime()) / (1000 * 60 * 60 * 24)
  );
  const isStalled =
    !["Hired", "Rejected"].includes(app.stage) && daysInStage > 10;

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <button className="btn btn-ghost btn-sm" onClick={onBack}>
            ← Back to Candidates
          </button>
          <div className="title-row">
            <h1>{app.candidateName}</h1>
            <StageBadge value={app.stage} />
            {isStalled && (
              <span className="stalled-tag">Stalled {daysInStage}d</span>
            )}
          </div>
          <p className="muted">
            {app.email} • Applied for <strong>{app.openingId?.title}</strong> (
            {app.openingId?.department}) via {app.source}
          </p>
        </div>

        {isRecruiter && (
          <div className="header-actions">
            <button
              className="btn btn-secondary"
              onClick={() => setEditing(true)}
            >
              Edit Details
            </button>

            {app.stage === "Rejected" ? (
              <button className="btn btn-primary" onClick={handleReinstate}>
                Reinstate to {app.rejectedFromStage}
              </button>
            ) : (
              <>
                {nextStage && (
                  <button
                    className="btn btn-primary"
                    onClick={() => runStageEndpoint("advance")}
                  >
                    Advance to {nextStage} →
                  </button>
                )}
                {app.stage !== "Hired" && (
                  <button className="btn btn-danger" onClick={handleReject}>
                    Reject
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {actionMsg && <div className="alert alert-error">{actionMsg}</div>}

      {/* Visual Stage Progress Stepper */}
      <div className="card">
        <div className="stepper">
          {STAGES.map((s, idx) => {
            const completed = currentIdx > idx;
            const current = app.stage === s;
            return (
              <div
                key={s}
                className={`step-item ${completed ? "done" : ""} ${
                  current ? "current" : ""
                }`}
              >
                <div className="step-dot">{completed ? "✓" : idx + 1}</div>
                <div className="step-label">{s}</div>
              </div>
            );
          })}
        </div>
        {app.stage === "Rejected" && (
          <div className="rejected-banner">
            Application rejected from <strong>{app.rejectedFromStage}</strong>.
            {isRecruiter &&
              ` Reinstating returns this candidate directly to ${app.rejectedFromStage}.`}
          </div>
        )}
      </div>

      <div className="detail-grid">
        {/* Left Column: Notes, Schedule & Interview Panel */}
        <div className="stack-md">
          <div className="card">
            <h3>Application Summary</h3>
            <div className="info-list">
              <div>
                <span className="muted text-xs">Current Stage Entered</span>
                <div>
                  {new Date(app.stageEnteredAt).toLocaleDateString()} ({daysInStage}{" "}
                  day{daysInStage === 1 ? "" : "s"} ago)
                </div>
              </div>
              <div>
                <span className="muted text-xs">Scheduled Interview</span>
                <div>
                  {app.interviewScheduledAt
                    ? new Date(app.interviewScheduledAt).toLocaleString()
                    : "Not scheduled"}
                </div>
              </div>
              <div>
                <span className="muted text-xs">Recruiter Notes</span>
                <div>{app.notes || "No notes added yet."}</div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3>Interview Panel</h3>
              <span className="muted text-xs">
                {app.assignedInterviewers?.length || 0} assigned
              </span>
            </div>

            {isRecruiter ? (
              <div className="stack-sm">
                {interviewers.map((u) => (
                  <label key={u._id} className="panel-check-row">
                    <input
                      type="checkbox"
                      checked={selectedPanelIds.includes(u._id)}
                      onChange={() => togglePanelMember(u._id)}
                    />
                    <div>
                      <div className="font-medium">{u.name}</div>
                      <div className="muted text-xs">{u.email}</div>
                    </div>
                  </label>
                ))}
                <button
                  className="btn btn-primary btn-sm"
                  disabled={savingPanel}
                  onClick={handleSavePanel}
                  style={{ marginTop: "0.5rem" }}
                >
                  {savingPanel ? "Updating Panel..." : "Save Interview Panel"}
                </button>
              </div>
            ) : (
              <div className="stack-sm">
                {(app.assignedInterviewers || []).map((u) => (
                  <div key={u._id} className="panel-member-chip">
                    <strong>{u.name}</strong>
                    <span className="muted text-xs">{u.email}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Append-Only Timeline & Feedback Form */}
        <div className="card">
          <div className="card-header">
            <h3>Immutable Activity & Feedback Timeline</h3>
            <span className="badge badge-archived">Append-Only Audit Log</span>
          </div>

          <form onSubmit={handleFeedbackSubmit} className="feedback-box">
            <textarea
              rows="3"
              placeholder="Add interview feedback or evaluation notes (permanently recorded)..."
              value={feedbackComment}
              onChange={(e) => setFeedbackComment(e.target.value)}
            />
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={submittingFeedback || !feedbackComment.trim()}
              >
                {submittingFeedback ? "Recording..." : "Post Feedback"}
              </button>
            </div>
          </form>

          <div className="timeline-list">
            {timeline.map((ev) => (
              <div key={ev._id} className="timeline-item">
                <div className="timeline-dot" />
                <div className="timeline-body">
                  <div className="timeline-top">
                    <span className="timeline-type">
                      {ev.type.replaceAll("_", " ")}
                    </span>
                    <span className="muted text-xs">
                      {new Date(ev.createdAt).toLocaleString()}
                    </span>
                  </div>
                  {ev.fromStage && ev.toStage && (
                    <div className="timeline-stages">
                      <StageBadge value={ev.fromStage} /> →{" "}
                      <StageBadge value={ev.toStage} />
                    </div>
                  )}
                  {ev.comment && <p className="timeline-comment">{ev.comment}</p>}
                  <div className="muted text-xs">
                    By {ev.actorId?.name || "System"} ({ev.actorId?.role})
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Edit Application Modal */}
      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit Candidate Details</h2>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setEditing(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="stack-md">
              <div className="form-group">
                <label>Candidate Name</label>
                <input
                  required
                  value={editForm.candidateName}
                  onChange={(e) =>
                    setEditForm({ ...editForm, candidateName: e.target.value })
                  }
                />
              </div>

              <div className="form-group">
                <label>Email</label>
                <input
                  type="email"
                  required
                  value={editForm.email}
                  onChange={(e) =>
                    setEditForm({ ...editForm, email: e.target.value })
                  }
                />
              </div>

              <div className="form-group">
                <label>Scheduled Interview</label>
                <input
                  type="datetime-local"
                  value={editForm.interviewScheduledAt}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      interviewScheduledAt: e.target.value,
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label>Notes</label>
                <textarea
                  rows="3"
                  value={editForm.notes}
                  onChange={(e) =>
                    setEditForm({ ...editForm, notes: e.target.value })
                  }
                />
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}