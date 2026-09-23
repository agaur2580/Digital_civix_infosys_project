import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import {
  getPetitionsApi,
  deletePetitionApi,
  getLocalPetitionsApi,
} from "../api/petitions";
import EditPetitionModal from "../components/EditPetitionModal";
import DeletePetitionModal from "../components/DeletePetitionModal";
import "../styles/petitions.css";

/* helper */
function formatStatus(status) {
  return String(status || "active").replaceAll("_", " ");
}

function getTimeAgo(dateString) {
  if (!dateString) return "Just now";
  const diff = Date.now() - new Date(dateString).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} minute${minutes > 1 ? "s" : ""} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? "s" : ""} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days > 1 ? "s" : ""} ago`;
}

export default function Petitions() {
  const [petitions, setPetitions] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const navigate = useNavigate();

  const [selectedPetition, setSelectedPetition] = useState(null);
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [searchParams] = useSearchParams();
  const query = (searchParams.get("q") || "").trim().toLowerCase();

  const [filters, setFilters] = useState({
    location: "",
    category: "",
    status: "active",
  });

  async function fetchPetitions() {
    setLoading(true);
    try {
      const res =
        user?.role === "official"
          ? await getLocalPetitionsApi({
              category: filters.category,
              status: filters.status,
            })
          : await getPetitionsApi(filters);
      setPetitions(res.data || []);
    } catch {
      setPetitions([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchPetitions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.location, filters.category, filters.status, user?.role]);

  function handleChange(e) {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  }

  const visiblePetitions = useMemo(() => {
    if (!query) return petitions;
    return petitions.filter((p) => {
      const haystack = `${p.title || ""} ${p.description || ""} ${p.category || ""}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [petitions, query]);

  async function handleDeleteConfirm(id) {
    try {
      setDeleting(true);
      setDeleteError("");
      await deletePetitionApi(id);
      setShowDelete(false);
      setSelectedPetition(null);
      fetchPetitions();
    } catch (err) {
      setDeleteError(err?.response?.data?.message || "Failed to delete petition");
      console.error(err);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="app-layout">
      <Sidebar />
      <div className="app-main">
        <Topbar />

        <main className="app-content">
          {/* HEADER */}
          <div className="pt-header">
            <div>
              <h2>Petitions</h2>
              <p>Browse, sign, and track petitions in your community.</p>
            </div>

            {user?.role === "citizen" ? (
              <button className="pt-create-btn" onClick={() => navigate("/petitions/new")}>
                Create Petition
              </button>
            ) : (
              <div className="pt-helper-text">
                Showing petitions in {user?.location}. Officials cannot create or sign.
              </div>
            )}
          </div>

          {/* FILTERS */}
          <div className="pt-controls">
            <div className="pt-filters">
              {user?.role !== "official" && (
                <input
                  name="location"
                  value={filters.location}
                  onChange={handleChange}
                  placeholder="Filter by location"
                />
              )}

              <select name="category" value={filters.category} onChange={handleChange}>
                <option value="">All Categories</option>
                <option value="Environment">Environment</option>
                <option value="Infrastructure">Infrastructure</option>
                <option value="Education">Education</option>
                <option value="Public Safety">Public Safety</option>
                <option value="Transportation">Transportation</option>
                <option value="Healthcare">Healthcare</option>
                <option value="Housing">Housing</option>
              </select>

              <select name="status" value={filters.status} onChange={handleChange}>
                <option value="">Status: All</option>
                <option value="active">Active</option>
                <option value="under_review">Under review</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          </div>

          {/* CONTENT */}
          {loading ? (
            <p className="pt-center">Loading...</p>
          ) : visiblePetitions.length === 0 ? (
            <p className="pt-center">No petitions found</p>
          ) : (
            <div className="pt-grid">
              {visiblePetitions.map((p) => {
                const goal = p.goal || 100;
                const signed = p.signatureCount || 0;
                const progress = Math.min((signed / goal) * 100, 100);

                return (
                  <div
                    key={p._id}
                    className="pt-card"
                    onClick={() => navigate(`/petitions/${p._id}`)}
                  >
                    {/* ACTION ICONS */}
                    {user?.role === "citizen" && String(p.creator?._id) === String(user._id) && (
                  <div className="pt-card-actions">
                    <span
                      className="pt-icon edit"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedPetition(p);
                        setShowEdit(true);
                      }}
                      title="Edit"
                    >
                      ✏️
                    </span>

                    <span
                      className="pt-icon delete"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedPetition(p);
                        setShowDelete(true);
                      }}
                      title="Delete"
                    >
                      🗑️
                    </span>
                  </div>
                )}

                    <div className="pt-progress">
                      <span style={{ width: `${progress}%` }} />
                    </div>

                    <div className="pt-time">⏱ {getTimeAgo(p.createdAt)}</div>
                    <div className="pt-meta-row">
                      <span>{p.category}</span>
                      <span>{p.location}</span>
                    </div>

                    <h3>{p.title}</h3>

                    <p className="pt-desc">{p.description?.slice(0, 90)}...</p>

                    <div className="pt-footer">
                      <span className="pt-count">
                        {signed} of {goal} signatures
                      </span>

                      <span className={`pt-status ${p.status || "active"}`}>
                        {formatStatus(p.status)}
                      </span>
                    </div>

                    <span className="pt-link">View details</span>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* EDIT */}
      {showEdit && selectedPetition && (
        <EditPetitionModal
          petition={selectedPetition}
          open={showEdit}
          onOpenChange={setShowEdit}
          onSaved={fetchPetitions}
        />
      )}

      {/* DELETE */}
      {showDelete && selectedPetition && (
        <DeletePetitionModal
          petition={selectedPetition}
          open={showDelete}
          onClose={() => setShowDelete(false)}
          onConfirm={handleDeleteConfirm}
          loading={deleting}
          error={deleteError}
        />
      )}
    </div>
  );
}
