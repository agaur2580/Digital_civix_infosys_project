import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import { useAuth } from "../hooks/useAuth";
import { createPoll } from "../api/polls";
import "../styles/polls.css";

export default function CreatePollPage() {
  const { user, showToast } = useAuth();
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [location, setLocation] = useState(user?.location || "");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function updateOption(index, value) {
    setOptions((current) => current.map((option, i) => (i === index ? value : option)));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    const cleaned = options.map((option) => option.trim()).filter(Boolean);
    if (!title.trim()) {
      setError("Poll title is required");
      return;
    }
    if (cleaned.length < 2) {
      setError("Add at least 2 options");
      return;
    }
    if (!location.trim()) {
      setError("Target location is required");
      return;
    }

    setLoading(true);
    try {
      await createPoll({
        question: title.trim(),
        options: cleaned,
        location: location.trim(),
      });
      showToast?.("success", "Poll created");
      navigate("/polls", { replace: true });
    } catch (err) {
      const message = err?.response?.data?.message || "Could not create poll";
      setError(message);
      showToast?.("error", message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app-layout">
      <Sidebar />
      <div className="app-main">
        <Topbar />
        <main className="app-content">
          <div className="pl-header">
            <div>
              <h2>Create Poll</h2>
              <p>Ask citizens in a location to vote on an issue.</p>
            </div>
          </div>

          <form className="pl-form" onSubmit={handleSubmit} noValidate>
            <label className="pl-field">
              Poll title
              <input value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>

            <div className="pl-field">
              <span>Options</span>
              {options.map((option, index) => (
                <div className="pl-option-row" key={index}>
                  <input
                    value={option}
                    placeholder={`Option ${index + 1}`}
                    onChange={(e) => updateOption(index, e.target.value)}
                  />
                  {options.length > 2 && (
                    <button type="button" onClick={() => setOptions(options.filter((_, i) => i !== index))}>
                      Remove
                    </button>
                  )}
                </div>
              ))}
              <button type="button" className="pl-add" onClick={() => setOptions([...options, ""])}>
                Add option
              </button>
            </div>

            <label className="pl-field">
              Target location
              <input value={location} onChange={(e) => setLocation(e.target.value)} />
            </label>

            {error && <p className="pl-error">{error}</p>}

            <div className="pl-form-actions">
              <button type="button" className="pl-secondary" onClick={() => navigate("/polls")} disabled={loading}>
                Cancel
              </button>
              <button className="pl-create-btn" type="submit" disabled={loading}>
                {loading ? "Creating..." : "Create poll"}
              </button>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}
