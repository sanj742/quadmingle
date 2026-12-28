"use client";
import { tr } from "./languages";
import { useState, useEffect } from "react";
import { api } from "./hubTypes";
import { age } from "./types";
type Review = {
  stats: Record<string, number>;
  reports: {
    id: number;
    kind: string;
    ref: number;
    content: string;
    image: string | null;
    owner: number;
    reason: string;
  }[];
  audit: {
    id: number;
    kind: string;
    decision: string;
    created: string;
    ref: number;
  }[];
  suspended: { id: number; name: string }[];
  preview: boolean;
};
export function Admin() {
  const [data, set] = useState<Review>(),
    [err, E] = useState(""),
    [busy, B] = useState(false);
  const load = () =>
    api<Review>("hub/admin")
      .then(set)
      .catch((e) => E(e.message));
  useEffect(() => {
    void load();
  }, []);
  async function decide(id: number, decision: string) {
    if (!confirm("Confirm " + decision + "?")) return;
    B(true);
    try {
      await api("hub/admin", { id, decision });
      await load();
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  if (!data) return <p>{err || "Loading…"}</p>;
  const { stats: s, reports, suspended, audit, preview } = data;
  return (
    <section className="adminView">
      {preview && (
        <article>
          Demo analytics · The campus administrator handles moderation in the
          live app.
        </article>
      )}
      {err && <p role="alert">{err}</p>}
      <div className="metrics">
        {Object.entries({
          Members: s.total,
          Verified: s.verified,
          "Active today": s.today,
          "Active this week": s.weekly,
          Posts: s.posts,
          Bookings: s.bookings,
          "Returning this week": s.eligible
            ? Math.round((s.returning_users * 100) / s.eligible) + "%"
            : "—",
          "Open reports": preview ? "Private" : reports.length,
        }).map(([name, v]) => (
          <article key={name}>
            <small>{name}</small>
            <strong>{v}</strong>
          </article>
        ))}
      </div>
      <p>
        Returning members are accounts at least seven days old that were active
        in the past seven calendar days.
      </p>
      {!preview && (
        <>
          <h3>{tr("Review queue")}</h3>
          {!reports.length && <article>No pending reports.</article>}
          {reports.map((r) => (
            <article key={r.id}>
              <small>
                {r.kind} #{r.ref} · Account #{r.owner}
              </small>
              <h4>{r.reason}</h4>
              <p>{r.content}</p>
              {r.image && (
                <img
                  className="assetPreview"
                  src={r.image}
                  alt="Reported content"
                />
              )}
              <div className="row">
                {[
                  "dismiss",
                  ...(r.kind === "user" ? [] : ["remove"]),
                  "suspend",
                ].map((d) => (
                  <button
                    disabled={busy}
                    className="outline"
                    key={d}
                    onClick={() => decide(r.id, d)}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </article>
          ))}
          <h3>{tr("Suspended accounts")}</h3>
          {suspended.map((p) => (
            <article className="spread" key={p.id}>
              {p.name}
              <button onClick={() => decide(p.id, "restore")} disabled={busy}>
                Restore
              </button>
            </article>
          ))}
          {!suspended.length && <p>None</p>}
          <h3>{tr("Recent decisions")}</h3>
          {audit.map((a) => (
            <p key={a.id}>
              {a.decision} · {a.kind} #{a.ref} · {age(a.created)}
            </p>
          ))}
        </>
      )}
    </section>
  );
}
