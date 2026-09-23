import React from "react";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";

const steps = [
  {
    title: "Create an account",
    body: "Register as a citizen or an official, add your location, and optionally submit a government ID for verification.",
  },
  {
    title: "Raise or sign a petition",
    body: "Citizens can create geo-tagged petitions, filter them by location, category, and status, then sign the ones they support.",
  },
  {
    title: "Vote in public polls",
    body: "Issue-specific polls collect public sentiment. Results update live as people vote.",
  },
  {
    title: "Officials respond and report",
    body: "Officials review petitions in their locality, post a comment or status update, and export monthly civic engagement reports.",
  },
];

export default function Help() {
  return (
    <div className="app-layout">
      <Sidebar />
      <div className="app-main">
        <Topbar />
        <main className="app-content">
          <h2 style={{ marginTop: 0 }}>Help & Support</h2>
          <p style={{ color: "#6b7280", maxWidth: 640 }}>
            Civix is a civic engagement platform for petitions, public sentiment polls, and official responses.
          </p>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 16,
              marginTop: 20,
            }}
          >
            {steps.map((step, index) => (
              <article
                key={step.title}
                style={{
                  background: "#fff",
                  border: "1px solid #e5e7eb",
                  borderRadius: 16,
                  padding: 18,
                }}
              >
                <div style={{ color: "#4f46e5", fontWeight: 700, marginBottom: 8 }}>
                  {index + 1}. {step.title}
                </div>
                <p style={{ margin: 0, color: "#4b5563", fontSize: 14, lineHeight: 1.5 }}>{step.body}</p>
              </article>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
