import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import { useAuth } from "../hooks/useAuth";
import { getSinglePetitionApi, signPetitionApi } from "../api/petitions";
import "../styles/petitions.css";

function formatStatus(status) {
  return String(status || "active").replaceAll("_", " ");
}

export default function PetitionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, showToast } = useAuth();
  const [petition, setPetition] = useState(null);
  const [loading, setLoading] = useState(true);
  const [signing, setSigning] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await getSinglePetitionApi(id);
        if (active) setPetition(res.data);
      } catch (err) {
        if (active) setError(err?.response?.data?.message || "Petition not found");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const isCitizen = user?.role === "citizen";
  const isCreator = String(petition?.creator?._id || petition?.creator) === String(user?._id);
  const alreadySigned = Boolean(petition?.signedByMe);
  const canSign = isCitizen && petition?.status === "active" && !alreadySigned && !isCreator;

  async function handleSign() {
    if (!canSign || signing) return;
    const previous = petition;
    setSigning(true);
    setError("");
    setPetition((current) => ({
      ...current,
      signedByMe: true,
      signatureCount: (current.signatureCount || 0) + 1,
    }));

    try {
      const res = await signPetitionApi(id);
      setPetition((current) => ({
        ...current,
        signedByMe: true,
        signatureCount: res.data?.signatureCount ?? current.signatureCount,
      }));
      showToast?.("success", "Petition signed");
    } catch (err) {
      setPetition(previous);
      const message = err?.response?.data?.message || "Could not sign petition";
      setError(message);
      showToast?.("error", message);
    } finally {
      setSigning(false);
    }
  }

  return (
    <div className="app-layout">
      <Sidebar />
      <div className="app-main">
        <Topbar />
        <main className="app-content">
          <button className="pt-secondary-btn" type="button" onClick={() => navigate("/petitions")}>
            Back to petitions
          </button>

          {loading ? (
            <p className="pt-center">Loading petition...</p>
          ) : !petition ? (
            <p className="pt-center">{error || "Petition not found"}</p>
          ) : (
            <article className="pt-detail">
              <div className="pt-detail-top">
                <span className="pt-chip">{petition.category}</span>
                <span className={`pt-status ${petition.status || "active"}`}>
                  {formatStatus(petition.status)}
                </span>
              </div>
              <h2>{petition.title}</h2>
              <p className="pt-detail-location">Location: {petition.location}</p>
              <p className="pt-detail-body">{petition.description}</p>
              <div className="pt-detail-meta">
                <span>
                  Created by {petition.creator?.name || "Unknown"} ({petition.creator?.role || "citizen"})
                </span>
                <strong>{petition.signatureCount || 0} signatures</strong>
              </div>

              {isCitizen && (
                <button className="pt-create-btn" type="button" onClick={handleSign} disabled={!canSign || signing}>
                  {signing
                    ? "Signing..."
                    : alreadySigned
                      ? "Already signed"
                      : petition.status !== "active"
                        ? "Signing closed"
                        : isCreator
                          ? "You created this petition"
                          : "Sign petition"}
                </button>
              )}

              {(petition.officialResponse?.comment || petition.officialResponseText || petition.officialResponseReadable) && (
                <section className="pt-official">
                  <h3>Official response</h3>
                  <p>{petition.officialResponse?.comment || petition.officialResponseText || petition.officialResponseReadable}</p>
                  <div className="pt-official-meta">
                    <span>Status: {formatStatus(petition.status)}</span>
                    <span>
                      {petition.officialResponse?.respondedAt || petition.respondedAt
                        ? new Date(petition.officialResponse?.respondedAt || petition.respondedAt).toLocaleString()
                        : "No timestamp"}
                    </span>
                  </div>
                </section>
              )}

              {user?.role === "official" && (
                <button className="pt-create-btn" type="button" onClick={() => navigate(`/governance/${petition._id || id}`)}>
                  Respond to petition
                </button>
              )}

              {error && <div className="pt-error" role="alert">{error}</div>}
            </article>
          )}
        </main>
      </div>
    </div>
  );
}
