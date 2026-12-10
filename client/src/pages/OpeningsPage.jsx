import { useEffect, useState, useCallback } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { StageBadge } from "../components/StageBadge";

const EMPTY_FORM = {
  title: "",
  department: "",
  description: "",
  status: "Open",
};

export function OpeningsPage({ onOpenOpeningCandidates }) {
  const { isRecruiter } = useAuth();
  const [openings, setOpenings] = useState([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modal state for create/edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadOpenings = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await apiRequest(
        `/openings?includeArchived=${includeArchived ? "true" : "false"}`
      );
      setOpenings(data.openings || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [includeArchived]);

  useEffect(() => {
    loadOpenings();
  }, [loadOpenings]);

  function openCreateModal() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEditModal(opening) {
    setEditingId(opening._id);
    setForm({
      title: opening.title,
      department: opening.department,
      description: opening.description,
      status: opening.status,
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await apiRequest(`/openings/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(form),
        });
      } else {
        await apiRequest("/openings", {
          method: "POST",
          body: JSON.stringify(form),
        });
      }
      setModalOpen(false);
      await loadOpenings();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleArchive(opening) {
    try {
      const action = opening.isArchived ? "restore" : "archive";
      await apiRequest(`/openings/${opening._id}/${action}`, {
        method: "POST",
      });
      await loadOpenings();
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Job Openings</h1>
          <p className="muted">
            Manage open requisitions, department pipelines, and archived roles.
          </p>
        </div>

        <div className="header-actions">
          <label className="checkbox-inline">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
            />
            <span>Show Archived</span>
          </label>

          {isRecruiter && (
            <button className="btn btn-primary" onClick={openCreateModal}>
              + New Job Opening
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="page-loading">Loading openings...</div>
      ) : openings.length === 0 ? (
        <div className="card empty-state">
          <p>No job openings match the current view.</p>
        </div>
      ) : (
        <div className="openings-grid">
          {openings.map((op) => (
            <div
              key={op._id}
              className={`card opening-card ${op.isArchived ? "is-archived" : ""}`}
            >
              <div className="opening-card-top">
                <div>
                  <span className="dept-tag">{op.department}</span>
                  <h3 className="opening-title">{op.title}</h3>
                </div>
                <div className="badge-stack">
                  <StageBadge value={op.status} />
                  {op.isArchived && (
                    <span className="badge badge-archived">Archived</span>
                  )}
                </div>
              </div>

              <p className="opening-desc">{op.description}</p>

              <div className="opening-meta">
                <span>
                  <strong>{op.applicationCount}</strong> candidate
                  {op.applicationCount === 1 ? "" : "s"}
                </span>
                <span className="muted text-xs">
                  Created {new Date(op.createdAt).toLocaleDateString()}
                </span>
              </div>

              <div className="opening-actions">
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => onOpenOpeningCandidates(op._id)}
                >
                  View Pipeline
                </button>

                {isRecruiter && (
                  <>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => openEditModal(op)}
                    >
                      Edit
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => toggleArchive(op)}
                    >
                      {op.isArchived ? "Restore" : "Archive"}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingId ? "Edit Job Opening" : "Create Job Opening"}</h2>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="stack-md">
              <div className="form-group">
                <label>Job Title</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., Senior Backend Engineer"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Department</label>
                  <input
                    required
                    value={form.department}
                    onChange={(e) =>
                      setForm({ ...form, department: e.target.value })
                    }
                    placeholder="e.g., Engineering"
                  />
                </div>

                <div className="form-group">
                  <label>Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value })
                    }
                  >
                    <option value="Open">Open</option>
                    <option value="Closed">Closed</option>
                    <option value="Draft">Draft</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>Role Description</label>
                <textarea
                  rows="4"
                  required
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Key responsibilities, skills, and hiring notes..."
                />
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                >
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Create Opening"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}