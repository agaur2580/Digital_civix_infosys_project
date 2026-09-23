import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import "../styles/auth.design.css";
import AuthHeader from "../components/AuthHeader";

export default function ForgotPassword() {
  const { register, handleSubmit, formState: { errors } } = useForm();
  const { forgotPassword, authLoading, error } = useAuth();
  const [successMessage, setSuccessMessage] = useState("");
  const [resetUrl, setResetUrl] = useState("");

  async function onSubmit(data) {
    const res = await forgotPassword(data.email);
    if (res.ok) {
      setSuccessMessage(res.data?.message || "Reset link generated.");
      setResetUrl(res.data?.resetUrl || "");
    }
  }

  return (
    <div className="di-page">
      <div className="di-card di-form-card" style={{ gridColumn: "1 / -1" }}>
        <div className="di-form-inner">
          <AuthHeader />
          <h1 className="di-title">Forgot Password</h1>
          <form onSubmit={handleSubmit(onSubmit)} className="di-form" noValidate>
            <div className="di-field">
              <label htmlFor="email" className="di-label">Email</label>
              <input
                id="email"
                className="di-input"
                {...register("email", {
                  required: "Email is required",
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: "Enter a valid email",
                  },
                })}
              />
              {errors.email && <div className="di-field-error">{errors.email.message}</div>}
            </div>

            {error && <div className="di-field-error">{error}</div>}
            {successMessage && <div style={{ color: "#166534", fontSize: "13px" }}>{successMessage}</div>}
            {resetUrl && (
              <div style={{ fontSize: "12px", wordBreak: "break-all" }}>
                Reset Link (dev): <a href={resetUrl}>{resetUrl}</a>
              </div>
            )}

            <button className="di-cta" type="submit" disabled={authLoading}>
              {authLoading ? "Sending..." : "Send Reset Link"}
            </button>
          </form>

          <div className="di-links single">
            <Link to="/login" className="di-link-left">Back to login</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
