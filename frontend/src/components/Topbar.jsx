import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export default function Topbar({ onMenuClick }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [query, setQuery] = useState("");
  const hasNotifications = false;

  const navItems = [
    { label: "Home", path: "/dashboard" },
    { label: "Petitions", path: "/petitions" },
    { label: "Polls", path: "/polls" },
    ...(user?.role === "official" ? [{ label: "Reports", path: "/reports" }] : []),
  ];

  function submitSearch(e) {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/petitions?q=${encodeURIComponent(q)}` : "/petitions");
  }

  return (
    <header className="db-topbar">
      {/* LEFT */}
      <div className="db-top-left">
        <button
          className="menu-btn"
          type="button"
          aria-label="Open menu"
          onClick={() => {
            if (onMenuClick) onMenuClick();
            else window.dispatchEvent(new Event("civix-toggle-menu"));
          }}
        >
          ☰
        </button>

        <form className="db-search" onSubmit={submitSearch}>
          <span>🔍</span>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search petitions..."
          />
        </form>
      </div>

      {/* CENTER NAV */}
      <nav className="db-top-nav">
        {navItems.map((item) => (
          <button
            key={item.path}
            onClick={() => navigate(item.path)}
            className={`nav-link ${
              location.pathname.startsWith(item.path) ? "active" : ""
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* RIGHT */}
      <div className="db-top-right">
        <button className="icon-btn">
          🔔
          {hasNotifications && <span className="notif-dot" />}
        </button>

        <div className="top-user">
          <div className="top-avatar">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <span className="top-name">{user?.name}</span>
        </div>
        <button className="logout-btn" type="button" onClick={logout}>
          Logout
        </button>
      </div>
    </header>
  );
}

