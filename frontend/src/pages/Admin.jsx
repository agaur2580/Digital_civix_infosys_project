// src/pages/Admin.jsx
import React, { useEffect, useMemo, useState } from "react";
import Topbar from "../components/Topbar";
import Sidebar from "../components/Sidebar";
import ViewPetitionModal from "../components/ViewPetitionModal";
import "../styles/dashboard.css";
import "../styles/admin.css";
import { useAuth } from "../hooks/useAuth";
import { Navigate } from "react-router-dom";
import { getLocalPetitionsApi } from "../api/petitions";

const STAT_MAP = [
  { key: "active", label: "Active Petitions" },
  { key: "under_review", label: "Under Review" },
  { key: "closed", label: "Closed" },
];

export default function Admin() {
  const { user, loading } = useAuth();

  const [petitions, setPetitions] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [perPage] = useState(6);
  const [toast, setToast] = useState(null);

  const [openView, setOpenView] = useState(false);
  const [selectedPetition, setSelectedPetition] = useState(null);

  // fetch local petitions
  useEffect(() => {
    if (!user || loading) return;
    (async () => {
      try {
        const res = await getLocalPetitionsApi();
        setPetitions(Array.isArray(res.data) ? res.data : []);
      } catch (e) {
        setToast({ kind: "info", text: e?.response?.data?.message || "Failed to load local petitions" });
      }
    })();
  }, [user, loading]);

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 2500);
      return () => clearTimeout(t);
    }
  }, [toast]);

  const categories = useMemo(() => {
    const setC = new Set(petitions.map(p => p.category).filter(Boolean));
    return ["All", ...Array.from(setC)];
  }, [petitions]);

  // guard
  if (!loading && !user) return <Navigate to="/login" replace />;
  if (!loading && user && user.role !== "official") return <Navigate to="/dashboard" replace />;

  const filtered = petitions.filter(p => {
    const q = query.trim().toLowerCase();
    if (q) {
      const blob = `${p.title || ""} ${p.category || ""} ${p.location || ""}`.toLowerCase();
      if (!blob.includes(q)) return false;
    }
    if (category !== "All" && p.category !== category) return false;
    if (statusFilter !== "All" && (p.status || "").toLowerCase() !== statusFilter) return false;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const pageData = filtered.slice((page - 1) * perPage, page * perPage);

  function handleView(p) {
    setSelectedPetition(p);
    setOpenView(true);
  }

  return (
    <div className="db-root">
      <Topbar />
      <div className="db-body">
        <aside className="db-sidebar">
          <Sidebar />
        </aside>

        <main className="db-main admin-main">
          <div className="admin-header">
            <div className="admin-title">
              <h1>Officials Governance Dashboard</h1>
              <p className="muted">Petitions in your location</p>
            </div>

            <div className="admin-actions">
              <div className="stat-row">
                {STAT_MAP.map(s => {
                  const count = petitions.filter(p => (p.status || "active") === s.key).length;
                  return (
                    <div key={s.key} className="admin-stat">
                      <div className="stat-value">{count}</div>
                      <div className="stat-label">{s.label}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <section className="admin-controls">
            <div className="search-row">
              <input
                placeholder="Search petitions..."
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(1); }}
                className="admin-input"
              />
              <select className="admin-select" value={category} onChange={e => { setCategory(e.target.value); setPage(1); }}>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <select className="admin-select" value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
                <option value="All">All statuses</option>
                <option value="active">Active</option>
                <option value="under_review">Under review</option>
                <option value="closed">Closed</option>
              </select>
              <button className="admin-btn" onClick={() => { setQuery(""); setCategory("All"); setStatusFilter("All"); setPage(1); }}>
                Reset
              </button>
            </div>
          </section>

          <section className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Signatures</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageData.length === 0 && (
                  <tr>
                    <td colSpan="7" style={{ textAlign: "center", padding: 28, color: "#666" }}>
                      No petitions found.
                    </td>
                  </tr>
                )}

                {pageData.map(p => (
                  <tr key={p._id}>
                    <td>{p.title}</td>
                    <td>{p.category}</td>
                    <td>{p.location}</td>
                    <td className="mono">{Number(p.signatureCount || 0)}</td>
                    <td>
                      <span className={`badge status-${(p.status || "active")}`}>
                        {(p.status || "active").replace("_", " ")}
                      </span>
                    </td>
                    <td>{p.createdAt ? new Date(p.createdAt).toLocaleDateString() : "-"}</td>
                    <td className="actions">
                      <button className="link-btn" onClick={() => handleView(p)}>View / Respond</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="admin-pager">
              <div>
                Showing {filtered.length === 0 ? 0 : Math.min(filtered.length, (page - 1) * perPage + 1)} -{" "}
                {Math.min(filtered.length, page * perPage)} of {filtered.length}
              </div>
              <div className="pager-controls">
                <button className="pager-btn" onClick={() => setPage(1)} disabled={page === 1}>First</button>
                <button className="pager-btn" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Prev</button>
                <span className="pager-info">Page {page} / {totalPages}</span>
                <button className="pager-btn" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>Next</button>
                <button className="pager-btn" onClick={() => setPage(totalPages)} disabled={page === totalPages}>Last</button>
              </div>
            </div>
          </section>
        </main>
      </div>

      {toast && (
        <div className={`admin-toast ${toast.kind === "success" ? "ok" : "info"}`}>
          {toast.text}
        </div>
      )}

      <ViewPetitionModal
        open={openView}
        onOpenChange={setOpenView}
        petition={selectedPetition}
      />
    </div>
  );
}
