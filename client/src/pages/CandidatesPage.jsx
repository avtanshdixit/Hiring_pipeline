import { useEffect, useState, useCallback } from "react";
import { apiRequest, downloadCsvSnapshot } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { StageBadge } from "../components/StageBadge";

const STAGES = ["Applied", "Screening", "Interview", "Offer", "Hired", "Rejected"];
const SOURCES = [
  "Referral",
  "LinkedIn",
  "Job Board",
  "Careers Page",
  "Agency",
  "Other",
];

export function CandidatesPage({
  initialOpeningId = "",
  onSelectApplication,
}) {
  const { isRecruiter, refreshStalledCount } = useAuth();

  // Query state (server-side)
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [openingId, setOpeningId] = useState(initialOpeningId);
  const [stage, setStage] = useState("");
  const [source, setSource] = useState("");
  const [sortBy, setSortBy] = useState("appliedDate");
  const [sortDir, setSortDir] = useState("desc");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(1);
  const limit = 10;

  // Data state
  const [openings, setOpenings] = useState([]);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkWorking, setBulkWorking] = useState(false);
  const [bulkReport, setBulkReport] = useState(null);

  // Add Candidate modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    openingId: initialOpeningId || "",
    candidateName: "",
    email: "",
    source: "LinkedIn",
    notes: "",
    interviewScheduledAt: "",
  });
  const [creating, setCreating] = useState(false);

  // Sync external openingId prop when drilling down from Openings/Dashboard
  useEffect(() => {
    setOpeningId(initialOpeningId || "");
    setPage(1);
  }, [initialOpeningId]);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    apiRequest("/openings?includeArchived=true")
      .then((res) => {
        const list = res.openings || [];
        setOpenings(list);
        if (!createForm.openingId && list.length > 0) {
          const firstActive = list.find((o) => !o.isArchived) || list[0];
          setCreateForm((prev) => ({ ...prev, openingId: firstActive._id }));
        }
      })
      .catch(() => {});
  }, []);

  const loadCandidates = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sortBy,
        sortDir,
        includeArchived: includeArchived ? "true" : "false",
      });
      if (debouncedSearch) params.set("search", debouncedSearch);
      if (openingId) params.set("openingId", openingId);
      if (stage) params.set("stage", stage);
      if (source) params.set("source", source);

      const data = await apiRequest(`/applications?${params.toString()}`);
      setItems(data.items || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
      setSelectedIds([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [
    page,
    limit,
    sortBy,
    sortDir,
    includeArchived,
    debouncedSearch,
    openingId,
    stage,
    source,
  ]);

  useEffect(() => {
    loadCandidates();
  }, [loadCandidates]);

  function toggleSelectAll(checked) {
    if (checked) {
      setSelectedIds(items.map((i) => i._id));
    } else {
      setSelectedIds([]);
    }
  }

  function toggleOne(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleBulkAction(action) {
    if (selectedIds.length === 0) return;
    let reason = "";
    if (action === "reject") {
      const input = window.prompt(
        "Optional rejection reason for selected candidates:"
      );
      if (input === null) return;
      reason = input.trim();
    }

    setBulkWorking(true);
    try {
      const report = await apiRequest("/applications/bulk", {
        method: "POST",
        body: JSON.stringify({
          action,
          applicationIds: selectedIds,
          reason,
        }),
      });
      setBulkReport(report);
      await loadCandidates();
      await refreshStalledCount();
    } catch (err) {
      alert(err.message);
    } finally {
      setBulkWorking(false);
    }
  }

  async function handleCsvExport() {
    try {
      await downloadCsvSnapshot();
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleCreateCandidate(e) {
    e.preventDefault();
    setCreating(true);
    try {
      await apiRequest("/applications", {
        method: "POST",
        body: JSON.stringify({
          ...createForm,
          interviewScheduledAt: createForm.interviewScheduledAt || null,
        }),
      });
      setCreateOpen(false);
      setCreateForm((prev) => ({
        ...prev,
        candidateName: "",
        email: "",
        notes: "",
        interviewScheduledAt: "",
      }));
      await loadCandidates();
    } catch (err) {
      alert(err.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>{isRecruiter ? "Candidate Pipeline" : "My Interview Panel"}</h1>
          <p className="muted">
            {isRecruiter
              ? "Search, filter, advance stages, and run bulk actions across applications."
              : "Unified list of candidates across all openings assigned to your interview panel."}
          </p>
        </div>

        {isRecruiter && (
          <div className="header-actions">
            <button className="btn btn-secondary" onClick={handleCsvExport}>
              ↓ Export Open CSV
            </button>
            <button
              className="btn btn-primary"
              onClick={() => setCreateOpen(true)}
            >
              + Add Candidate
            </button>
          </div>
        )}
      </div>

      {/* Server-side Search & Filter Bar */}
      <div className="card filter-card">
        <div className="filters-grid">
          <input
            type="search"
            placeholder="Search candidate name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            value={openingId}
            onChange={(e) => {
              setOpeningId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Job Openings</option>
            {openings.map((op) => (
              <option key={op._id} value={op._id}>
                {op.title} {op.isArchived ? "(Archived)" : ""}
              </option>
            ))}
          </select>

          <select
            value={stage}
            onChange={(e) => {
              setStage(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Stages</option>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Sources</option>
            {SOURCES.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>

          <select
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [sb, sd] = e.target.value.split(":");
              setSortBy(sb);
              setSortDir(sd);
              setPage(1);
            }}
          >
            <option value="appliedDate:desc">Sort: Applied Date (Newest)</option>
            <option value="appliedDate:asc">Sort: Applied Date (Oldest)</option>
            <option value="stage:asc">Sort: Stage (Applied → Rejected)</option>
            <option value="stage:desc">Sort: Stage (Reverse)</option>
            <option value="lastUpdate:desc">Sort: Last Update (Recent)</option>
          </select>
        </div>

        <div className="filter-footer">
          <span className="muted text-sm">
            Showing <strong>{items.length}</strong> of <strong>{total}</strong>{" "}
            matching candidate{total === 1 ? "" : "s"}
          </span>

          <div className="header-actions">
            <label className="checkbox-inline text-sm">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => {
                  setIncludeArchived(e.target.checked);
                  setPage(1);
                }}
              />
              <span>Include Archived Openings</span>
            </label>

            {(search || openingId || stage || source) && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setSearch("");
                  setOpeningId("");
                  setStage("");
                  setSource("");
                  setPage(1);
                }}
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bulk Action Bar (Recruiter only when rows selected) */}
      {isRecruiter && selectedIds.length > 0 && (
        <div className="bulk-bar">
          <span>
            <strong>{selectedIds.length}</strong> candidate
            {selectedIds.length === 1 ? "" : "s"} selected
          </span>
          <div className="header-actions">
            <button
              className="btn btn-primary btn-sm"
              disabled={bulkWorking}
              onClick={() => handleBulkAction("advance")}
            >
              Advance Selected →
            </button>
            <button
              className="btn btn-danger btn-sm"
              disabled={bulkWorking}
              onClick={() => handleBulkAction("reject")}
            >
              Reject Selected
            </button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setSelectedIds([])}
            >
              Deselect
            </button>
          </div>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      {/* Candidates Table */}
      <div className="card">
        {loading ? (
          <div className="page-loading">Loading candidates...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  {isRecruiter && (
                    <th style={{ width: "36px" }}>
                      <input
                        type="checkbox"
                        checked={
                          items.length > 0 && selectedIds.length === items.length
                        }
                        onChange={(e) => toggleSelectAll(e.target.checked)}
                      />
                    </th>
                  )}
                  <th>Candidate</th>
                  <th>Job Opening</th>
                  <th>Stage</th>
                  <th>Source</th>
                  <th>Interview Panel</th>
                  <th>Days in Stage</th>
                  <th>Applied</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={isRecruiter ? 8 : 7} className="empty-cell">
                      No candidates found matching your filters.
                    </td>
                  </tr>
                ) : (
                  items.map((app) => {
                    const daysInStage = Math.floor(
                      (Date.now() - new Date(app.stageEnteredAt).getTime()) /
                        (1000 * 60 * 60 * 24)
                    );
                    const isStalled =
                      !["Hired", "Rejected"].includes(app.stage) &&
                      daysInStage > 10;

                    return (
                      <tr
                        key={app._id}
                        className="clickable-row"
                        onClick={() => onSelectApplication(app._id)}
                      >
                        {isRecruiter && (
                          <td onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(app._id)}
                              onChange={() => toggleOne(app._id)}
                            />
                          </td>
                        )}
                        <td>
                          <div className="font-medium">{app.candidateName}</div>
                          <div className="muted text-xs">{app.email}</div>
                        </td>
                        <td>
                          <div>{app.openingId?.title || "—"}</div>
                          <div className="muted text-xs">
                            {app.openingId?.department}
                          </div>
                        </td>
                        <td>
                          <StageBadge value={app.stage} />
                          {app.stage === "Rejected" && app.rejectedFromStage && (
                            <div className="muted text-xs">
                              from {app.rejectedFromStage}
                            </div>
                          )}
                        </td>
                        <td>{app.source}</td>
                        <td>
                          {app.assignedInterviewers?.length > 0 ? (
                            <div className="panel-pills">
                              {app.assignedInterviewers.map((u) => (
                                <span key={u._id} className="mini-pill">
                                  {u.name}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="muted text-xs">Unassigned</span>
                          )}
                        </td>
                        <td>
                          <span
                            className={
                              isStalled ? "stalled-tag" : "muted text-sm"
                            }
                          >
                            {daysInStage}d {isStalled ? "⚠" : ""}
                          </span>
                        </td>
                        <td className="muted text-sm">
                          {new Date(app.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="pagination-bar">
            <button
              className="btn btn-secondary btn-sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ← Previous
            </button>
            <span className="text-sm">
              Page <strong>{page}</strong> of <strong>{totalPages}</strong>
            </span>
            <button
              className="btn btn-secondary btn-sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next →
            </button>
          </div>
        )}
      </div>

      {/* Add Candidate Modal */}
      {createOpen && (
        <div className="modal-backdrop" onClick={() => setCreateOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add Candidate Application</h2>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setCreateOpen(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCandidate} className="stack-md">
              <div className="form-group">
                <label>Job Opening</label>
                <select
                  required
                  value={createForm.openingId}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, openingId: e.target.value })
                  }
                >
                  {openings
                    .filter((o) => !o.isArchived)
                    .map((op) => (
                      <option key={op._id} value={op._id}>
                        {op.title} ({op.department})
                      </option>
                    ))}
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Candidate Name</label>
                  <input
                    required
                    value={createForm.candidateName}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        candidateName: e.target.value,
                      })
                    }
                    placeholder="Full name"
                  />
                </div>

                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    required
                    value={createForm.email}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, email: e.target.value })
                    }
                    placeholder="candidate@email.com"
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Application Source</label>
                  <select
                    value={createForm.source}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, source: e.target.value })
                    }
                  >
                    {SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Interview Date (Optional)</label>
                  <input
                    type="datetime-local"
                    value={createForm.interviewScheduledAt}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        interviewScheduledAt: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Initial Notes</label>
                <textarea
                  rows="3"
                  value={createForm.notes}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, notes: e.target.value })
                  }
                  placeholder="Resume highlights, referral details..."
                />
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setCreateOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={creating}
                >
                  {creating ? "Adding..." : "Create Application"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Action Result Report Modal (Goal 7) */}
      {bulkReport && (
        <div className="modal-backdrop" onClick={() => setBulkReport(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>
                Bulk {bulkReport.action === "advance" ? "Advance" : "Reject"}{" "}
                Report
              </h2>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setBulkReport(null)}
              >
                ✕
              </button>
            </div>

            <div className="bulk-summary-pills">
              <span className="badge badge-hired">
                Succeeded: {bulkReport.summary.succeeded}
              </span>
              <span className="badge badge-rejected">
                Refused: {bulkReport.summary.refused}
              </span>
            </div>

            <div className="stack-sm" style={{ maxHeight: "320px", overflowY: "auto" }}>
              {bulkReport.results.map((r) => (
                <div
                  key={r.applicationId}
                  className={`report-row ${
                    r.status === "succeeded" ? "ok" : "fail"
                  }`}
                >
                  <div>
                    <strong>{r.candidateName || r.applicationId}</strong>
                    <div className="text-xs muted">
                      {r.status === "succeeded"
                        ? `${r.fromStage} → ${r.toStage}`
                        : r.reason}
                    </div>
                  </div>
                  <StageBadge
                    value={r.status === "succeeded" ? r.toStage : "Rejected"}
                  />
                </div>
              ))}
            </div>

            <div className="modal-footer">
              <button
                className="btn btn-primary"
                onClick={() => setBulkReport(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}