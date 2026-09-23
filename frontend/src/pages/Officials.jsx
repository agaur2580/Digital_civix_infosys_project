import React from "react";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import "../styles/admin.css"; // optional if you want same styling, else remove

export default function Officials() {
  return (
    <div className="app-layout">
      <Sidebar />

      <div className="app-main">
        <Topbar />

        <main className="app-content" style={{ padding: 20 }}>
          <h2>Officials</h2>
          <p style={{ color: "#6b7280", marginTop: 6 }}>
            This section is reserved for officials. You can use it to show officials list,
            governance tools, or admin controls.
          </p>

          <div style={{ marginTop: 20, padding: 16, border: "1px solid #e5e7eb", borderRadius: 12 }}>
            <strong>✅ Working</strong>
            <p style={{ marginTop: 6 }}>
              The <code>/officials</code> route is now active. Next, we can connect it to backend data if needed.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
