import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

function NavItem({ icon, label, to, active }) {
  const navigate = useNavigate();

  return (
    <div
      className={`sb-item ${
        active ? "sb-item-active" : ""
      } transition-transform duration-150 active:scale-[0.98]`}
      onClick={() => {
        navigate(to);
        window.dispatchEvent(new Event("civix-close-menu"));
      }}
      role="button"
      tabIndex={0}
    >
      <span className="sb-icon">{icon}</span>
      <span className="sb-label">{label}</span>
      {active && <span className="sb-arrow">›</span>}
    </div>
  );
}

export default function Sidebar() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;

  const avatarLetter = user?.name?.charAt(0)?.toUpperCase();
  const isOfficial = user?.role === "official";
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const toggle = () => setMenuOpen((open) => !open);
    const close = () => setMenuOpen(false);
    window.addEventListener("civix-toggle-menu", toggle);
    window.addEventListener("civix-close-menu", close);
    return () => {
      window.removeEventListener("civix-toggle-menu", toggle);
      window.removeEventListener("civix-close-menu", close);
    };
  }, []);

  return (
    <>
    {menuOpen && <div className="sb-overlay" onClick={() => setMenuOpen(false)} />}
    <aside
      className={`sb-root transition-transform duration-200 ${menuOpen ? "sb-open" : ""}`}
      style={{ display: "flex", flexDirection: "column" }}
    >
      {/* BRAND */}
      <div
        className="sb-brand transition-transform duration-150 active:scale-[0.98]"
        onClick={() => {
          navigate("/");
          window.dispatchEvent(new Event("civix-close-menu"));
        }}
        role="button"
        tabIndex={0}
      >
        <div className="sb-brand-icon">🏛️</div>
        <div className="sb-brand-text">
          Civix <span className="sb-beta">BETA</span>
        </div>
      </div>

      {/* PROFILE */}
      <div className="pc-root-sidebar">
        <div className="pc-avatar-sidebar">{avatarLetter}</div>
        <div className="pc-info">
          <div className="pc-name-sidebar">{user?.name}</div>
          <div className="pc-role-sidebar">
            {user?.role}
            {user?.isVerified ? " · Verified" : ""}
          </div>
          <div className="pc-loc-sidebar">{user?.location}</div>
          <div className="pc-email-sidebar">{user?.email}</div>
        </div>
      </div>

      {/* NAVIGATION */}
      <div className="sb-items" style={{ flex: 1 }}>
        <NavItem
          to="/dashboard"
          label="Dashboard"
          icon="🏠"
          active={path === "/dashboard"}
        />

        <NavItem
          to="/petitions"
          label="Petitions"
          icon="📝"
          active={path.startsWith("/petitions")}
        />

        <NavItem
          to="/polls"
          label="Polls"
          icon="📊"
          active={path.startsWith("/polls")}
        />

        {/* ✅ OFFICIAL-ONLY LINKS (Milestone 4) */}
        {isOfficial && (
          <>
            <NavItem
              to="/governance"
              label="Governance"
              icon="🛡️"
              active={path.startsWith("/governance")}
            />

            <NavItem
              to="/reports"
              label="Reports"
              icon="📈"
              active={path.startsWith("/reports")}
            />
          </>
        )}

        <NavItem
          to="/settings"
          label="Settings"
          icon="⚙️"
          active={path.startsWith("/settings")}
        />
      </div>

      {/* HELP & SUPPORT */}
      <div
        className={`sb-item ${
          path.startsWith("/help") ? "sb-item-active" : ""
        } transition-transform duration-150 active:scale-[0.98]`}
        onClick={() => {
          navigate("/help");
          window.dispatchEvent(new Event("civix-close-menu"));
        }}
        role="button"
        tabIndex={0}
        style={{
          marginTop: "auto",
          outline: "none",
          border: "none",
          boxShadow: "none",
          userSelect: "none",
        }}
        onMouseDown={(e) => e.preventDefault()}
      >
        <span className="sb-icon">❓</span>
        <span className="sb-label">Help & Support</span>
        {path.startsWith("/help") && <span className="sb-arrow">›</span>}
      </div>
    </aside>
    </>
  );
}
