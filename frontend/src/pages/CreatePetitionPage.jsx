import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import { useAuth } from "../hooks/useAuth";
import { createPetitionApi } from "../api/petitions";
import "../styles/petitions.css";

const CATEGORIES = [
  "Environment",
  "Infrastructure",
  "Education",
  "Public Safety",
  "Transportation",
  "Healthcare",
  "Housing",
];

export default function CreatePetitionPage() {
  const { user, showToast } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "",
    location: user?.location || "",
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");

  function update(e) {
    setForm((current) => ({ ...current, [e.target.name]: e.target.value }));
  }

  function validate() {
    const next = {};
    if (!form.title.trim()) next.title = "Title is required";
    if (!form.description.trim()) next.description = "Description is required";
    if (!form.category) next.category = "Category is required";
    if (!form.location.trim()) next.location = "Location is required";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    if (!validate()) return;

    setLoading(true);
    try {
      await createPetitionApi({
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        location: form.location.trim(),
      });
      showToast?.("success", "Petition created");
      navigate("/petitions", { replace: true });
    } catch (err) {
      const message = err?.response?.data?.message || "Could not create petition";
      setFormError(message);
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
          <div className="pt-header">
            <div>
              <h2>Create Petition</h2>
              <p>Raise a local issue for your community to sign.</p>
            </div>
          </div>

          <form className="pt-form" onSubmit={handleSubmit} noValidate>
            <label className="pt-field">
              Petition title
              <input name="title" value={form.title} onChange={update} />
              {errors.title && <span className="pt-error">{errors.title}</span>}
            </label>

            <label className="pt-field">
              Description
              <textarea name="description" rows={5} value={form.description} onChange={update} />
              {errors.description && <span className="pt-error">{errors.description}</span>}
            </label>

            <label className="pt-field">
              Category
              <select name="category" value={form.category} onChange={update}>
                <option value="">Select a category</option>
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
              {errors.category && <span className="pt-error">{errors.category}</span>}
            </label>

            <label className="pt-field">
              Location
              <input name="location" value={form.location} onChange={update} />
              {errors.location && <span className="pt-error">{errors.location}</span>}
            </label>

            {formError && <div className="pt-error" role="alert">{formError}</div>}

            <div className="pt-form-actions">
              <button type="button" className="pt-secondary-btn" onClick={() => navigate("/petitions")} disabled={loading}>
                Cancel
              </button>
              <button className="pt-create-btn" type="submit" disabled={loading}>
                {loading ? "Creating..." : "Submit petition"}
              </button>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}
