import React, { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import "../styles/auth.design.css";
import AuthHeader from "../components/AuthHeader";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const tokenFromQuery = useMemo(() => searchParams.get("token") || "", [searchParams]);
  const [successMessage, setSuccessMessage] = useState("");
  const { resetPassword, authLoading, error } = useAuth();
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: { token: tokenFromQuery },
  });

  async function onSubmit(data) {
    const res = await resetPassword({
      token: data.token,
      password: data.password,
      confirmPassword: data.confirmPassword,
    });

    if (res.ok) {
      setSuccessMessage(res.data?.message || "Password reset successful.");
      setTimeout(() => navigate("/login"), 1200);
    }
  }

  return (
    <div className="di-page">
      <div className="di-card di-form-card" style={{ gridColumn: "1 / -1" }}>
        <div className="di-form-inner">
          <AuthHeader />
          <h1 className="di-title">Reset Password</h1>
          <form onSubmit={handleSubmit(onSubmit)} className="di-form" noValidate>
            <div className="di-field">
              <label htmlFor="token" className="di-label">Reset Token</label>
              <input
                id="token"
                className="di-input"
                {...register("token", { required: "Reset token is required" })}
              />
              {errors.token && <div className="di-field-error">{errors.token.message}</div>}
            </div>

            <div className="di-field">
              <label htmlFor="password" className="di-label">New Password</label>
              <input
                id="password"
                type="password"
                className="di-input"
                {...register("password", {
                  required: "Password is required",
                  minLength: { value: 6, message: "Minimum 6 characters" },
                })}
              />
              {errors.password && <div className="di-field-error">{errors.password.message}</div>}
            </div>

            <div className="di-field">
              <label htmlFor="confirmPassword" className="di-label">Confirm Password</label>
              <input
                id="confirmPassword"
                type="password"
                className="di-input"
                {...register("confirmPassword", { required: "Confirm your password" })}
              />
              {errors.confirmPassword && <div className="di-field-error">{errors.confirmPassword.message}</div>}
            </div>

            {error && <div className="di-field-error">{error}</div>}
            {successMessage && <div style={{ color: "#166534", fontSize: "13px" }}>{successMessage}</div>}

            <button className="di-cta" type="submit" disabled={authLoading}>
              {authLoading ? "Resetting..." : "Reset Password"}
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
