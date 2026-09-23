import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import PollResults from "../components/PollResults";
import { getPollById, votePoll } from "../api/polls";
import "../styles/pollDetails.css";

export default function PollDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, showToast } = useAuth();

  const [poll, setPoll] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hasVoted, setHasVoted] = useState(false);
  const [selectedOption, setSelectedOption] = useState(null);
  const [voting, setVoting] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(null);

  const fetchPoll = async ({ quiet = false } = {}) => {
    try {
      if (!quiet) setLoading(true);
      setError(null);

      const res = await getPollById(id);
      setPoll(res.data);
      setHasVoted(Boolean(res.data?.hasVoted));
    } catch (err) {
      if (!quiet) setError(err?.response?.data?.message || "Unable to load poll details");
    } finally {
      if (!quiet) setLoading(false);
    }
  };

  useEffect(() => {
    fetchPoll();
    const timer = setInterval(() => fetchPoll({ quiet: true }), 8000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user?.id]);

  const handleVote = async () => {
    if (selectedOption === null || voting || hasVoted || user?.role !== "citizen") return;
    const choice = poll.options.find((option) => option.id === selectedOption);
    if (!choice) return;

    setVoting(true);
    try {
      await votePoll(id, choice.text);
      setHasVoted(true);
      setNotice("Your vote was recorded.");
      showToast?.("success", "Vote recorded");
      await fetchPoll({ quiet: true });
    } catch (err) {
      const message = err?.response?.data?.message || "Unable to submit vote";
      setNotice("");
      showToast?.("error", message);
      setError(message);
    } finally {
      setVoting(false);
    }
  };

  if (loading) {
    return (
      <div className="app-layout">
        <Sidebar />
        <div className="app-main">
          <Topbar />
          <main className="app-content">
            <p className="pl-center">Loading poll...</p>
          </main>
        </div>
      </div>
    );
  }

  if (error || !poll) {
    return (
      <div className="app-layout">
        <Sidebar />
        <div className="app-main">
          <Topbar />
          <main className="app-content">
            <p className="pl-center" style={{ color: "red" }}>
              {error || "Poll not found"}
            </p>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="app-layout">
      <Sidebar />
      <div className="app-main">
        <Topbar />

        <main className="app-content">
          <div className="poll-details-page">
            <button className="pd-back" onClick={() => navigate("/polls")}>
              ← Back to Polls
            </button>

            <div className="pd-layout">
              <div className="pd-left">
                <div className="pd-card">
                  <div className="pd-badges">
                    <span className="pd-status">{poll.status}</span>
                    <span className="pd-official">
                      {user?.role === "citizen" ? "Citizen" : "Official"}
                    </span>
                  </div>

                  <h2>{poll.question}</h2>

                  <div className="pd-meta">
                    <span>📍 {poll.location}</span>
                    <span>👤 {poll.createdBy}</span>
                    <span>📅 {new Date(poll.createdAt).toLocaleDateString()}</span>
                  </div>

                  {user?.role === "official" && (
                    <div className="pd-info">
                      <strong>Officials cannot vote</strong>
                      <p>Only citizens can participate in polls.</p>
                    </div>
                  )}

                  {user?.role === "citizen" && !hasVoted && poll.status === "active" && (
                    <div className="pd-vote-glass">
                      <p className="pd-vote-title">Select your choice:</p>

                      <div className="pd-vote-options">
                        {poll.options.map((o) => (
                          <div
                            key={o.id}
                            className={`pd-vote-option ${
                              selectedOption === o.id ? "selected" : ""
                            }`}
                            onClick={() => setSelectedOption(o.id)}
                          >
                            <span className="pd-radio" />
                            <span className="pd-option-text">{o.text}</span>
                          </div>
                        ))}
                      </div>

                      <button
                        className="pd-submit-gradient"
                        disabled={selectedOption === null || voting}
                        onClick={handleVote}
                      >
                        {voting ? "Submitting..." : "Submit Vote"}
                      </button>
                    </div>
                  )}

                  {hasVoted && (
                    <div className="pd-success-glass">
                      <div className="pd-success-icon">✓</div>
                      <div>
                        <strong>{notice || "You’ve already voted"}</strong>
                        <p>Thank you for participating. Results refresh automatically.</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="pd-right">
                <PollResults options={poll.options} />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
