import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import { useAuth } from "../hooks/useAuth";
import { getPolls } from "../api/polls";
import "../styles/polls.css";

export default function Polls() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState("all");
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  /* =======================
     FETCH POLLS FROM BACKEND
     ======================= */
  const fetchPolls = async () => {
    try {
      setLoading(true);
      setError(null);

      const res = await getPolls(activeTab === "all" ? {} : { status: activeTab });
      const data = res.data || [];

      const normalized = data.map((p) => ({
        id: p._id,
        question: p.title,
        location: p.targetLocation,
        status: p.status,
        createdAt: p.createdAt,
        votes: p.totalVotes || 0,
      }));

      setPolls(normalized);
    } catch (err) {
      console.error(err);
      setError(err?.response?.data?.message || err?.message || "Unable to load polls");
    } finally {
      setLoading(false);
    }
  };

  /* =======================
     INITIAL LOAD / FILTER CHANGES
     ======================= */
  useEffect(() => {
    fetchPolls();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, user?.location, user?.role]);

  return (
    <div className="app-layout">
      <Sidebar />

      <div className="app-main">
        <Topbar />

        <main className="app-content">
          {/* HEADER */}
          <div className="pl-header">
            <div>
              <h2>
                Polls{" "}
                {user?.role === "official" && (
                  <span className="pl-badge">Official</span>
                )}
              </h2>
              <p>Polls for {user?.location || "your location"}.</p>
            </div>

            {user?.role === "official" ? (
              <button className="pl-create-btn" onClick={() => navigate("/polls/new")}>
                Create Poll
              </button>
            ) : (
              <p className="pl-note">Citizens can vote. Only officials can create polls.</p>
            )}
          </div>

          {/* TABS + LOCATION */}
          <div className="pl-controls">
            <div className="pl-tabs">
              {["all", "active", "closed"].map((tab) => (
                <button
                  key={tab}
                  className={`pl-tab ${activeTab === tab ? "active" : ""}`}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab === "all"
                    ? "All Polls"
                    : tab.charAt(0).toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </div>

          </div>

          {/* CONTENT */}
          {loading && <p className="pl-center">Loading polls...</p>}

          {!loading && error && (
            <p className="pl-center" style={{ color: "red" }}>
              {error}
            </p>
          )}

          {!loading && !error && (
            <div className="pl-grid">
              {polls.map((poll) => (
                  <div
                    key={poll.id}
                    className="pl-card"
                    onClick={() => navigate(`/polls/${poll.id}`)}
                  >
                    <span className={`pl-status ${poll.status}`}>
                      {poll.status}
                    </span>

                    <h3>{poll.question}</h3>

                    <div className="pl-meta">
                      <span>📍 {poll.location}</span>
                      <span>👥 {poll.votes} votes</span>
                    </div>

                    {/* ✅ cleaner date */}
                    <div className="pl-date">
                      Created{" "}
                      {poll.createdAt
                        ? new Date(poll.createdAt).toLocaleDateString()
                        : "-"}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </main>
      </div>

    </div>
  );
}
