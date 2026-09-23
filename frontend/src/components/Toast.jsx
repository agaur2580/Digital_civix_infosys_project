import React from "react";
import { useAuth } from "../hooks/useAuth";
import "../styles/toast.css";

export default function Toast() {
  const { toast, clearToast } = useAuth();
  if (!toast?.message) return null;

  return (
    <div className={`toast toast-${toast.type || "error"}`} role="status">
      <span>{toast.message}</span>
      <button type="button" className="toast-close" onClick={clearToast} aria-label="Dismiss">
        ×
      </button>
    </div>
  );
}
