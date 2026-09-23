// src/components/GlobalLoader.jsx
import React from "react";
import { useAuth } from "../hooks/useAuth";
import "../styles/globalloader.css";

export default function GlobalLoader() {
  const { authLoading, loading } = useAuth();

  if (!authLoading && !loading) return null;

  return (
    <div className="gl-overlay">
      <div className="gl-spinner"></div>
    </div>
  );
}
