"use client";
import { CollegeField, type College } from "./CollegeField";
import { tr } from "./languages";
import { useEffect, useState, useRef, FormEvent, ReactNode } from "react";
import { X, ArrowRight, Flag, Send, LockKeyhole, Radio } from "lucide-react";
import { api, report, type Item, type Kind, type Props } from "./hubTypes";
import { age } from "./types";
import { celebrate } from "./Feedback";
import { Voice } from "./Voice";
export function Sheet({
  close,
  title,
  children,
  wide = false,
}: {
  close: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      className={"hubSheet" + (wide ? " wide" : "")}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="spread">
        <h2>{title}</h2>
        <button className="circle" aria-label={tr("Close")} onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export const verbs = {
  squad: "Start a squad",
  market: "List an item",
  study: "Share study material",
  opportunity: "Post an opportunity",
  room: "Host a room",
  story: "Add a story",
  place: "Add a place",
  poll: "Create a poll",
};
const options: Record<Kind, string[]> = {
  market: ["Sell", "Rent", "Swap", "Free"],
  study: ["Notes", "Past paper", "Resource", "Study guide"],
  opportunity: [
    "Internship",
    "Scholarship",
    "Freelance",
    "Referral",
    "Job",
    "Competition",
  ],
  place: ["Study", "Food", "Arts", "Sports", "Outdoors", "Services"],
  room: ["Music", "Workshop", "Open chat", "Q&A", "Study"],
  squad: [
    "Coding",
    "Travel",
    "Music",
    "Study",
    "Startups",
    "Fitness",
    "Photography",
    "Sports",
    "Design",
    "Other",
  ],
  poll: [],
  story: [],
};
export function Editor({
  kind,
  close,
  finish,
  demo,
}: {
  kind: Kind;
  close: () => void;
  finish: (id: number) => void;
  demo: boolean;
}) {
  const [busy, set] = useState(false),
    [err, E] = useState(""),
    [cat, C] = useState(options[kind][0]),
    [preview, P] = useState("");
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    set(true);
    E("");
    try {
      const f = new FormData(ev.currentTarget);
      const b: Record<string, unknown> = { kind };
      for (const [key, v] of f) {
        if (v instanceof File) {
          if (!v.size) continue;
          if (v.size > 4194304) throw Error("File must be smaller than 4 MB.");
          const value = await new Promise<string>((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(String(r.result));
            r.onerror = () => reject(Error("Unable to read file."));
            r.readAsDataURL(v);
          });
          b[v.type === "application/pdf" ? "pdf" : "image"] = value;
        } else if (key !== "option" && v.trim())
          b[key] = ["capacity", "lat", "lng", "price"].includes(key)
            ? Number(v)
            : v.trim();
      }
      if (kind === "poll")
        b.options = f
          .getAll("option")
          .map((x) => String(x).trim())
          .filter(Boolean);
      const r = await api<{ id: number }>("hub/create", b);
      if (b.image) celebrate();
      finish(r.id);
    } catch (e) {
      E((e as Error).message);
    } finally {
      set(false);
    }
  }
  return (
    <Sheet
      close={() => {
        if (!busy) close();
      }}
      title={tr(verbs[kind])}
    >
      <form onSubmit={submit}>
        {demo && (
          <small className="warning">
            {tr("Shared demo · Use fictional details only.")}{" "}
          </small>
        )}
        <label>
          {kind === "poll"
            ? tr("Question")
            : kind === "story"
              ? tr("Caption")
              : kind === "place"
                ? tr("Place name")
                : tr("Title")}
          <input
            autoFocus
            name="title"
            required
            maxLength={110}
            placeholder={
              kind === "squad"
                ? tr("What are you doing together?")
                : kind === "poll"
                  ? tr("What would you like to ask?")
                  : kind === "market"
                    ? tr("What are you listing?")
                    : ""
            }
          />
        </label>
        {!!options[kind].length && (
          <label>
            {tr("Category")}{" "}
            <select
              name="category"
              value={cat}
              onChange={(e) => C(e.target.value)}
            >
              {options[kind].map((x) => (
                <option key={x} value={x}>
                  {tr(x)}
                </option>
              ))}
            </select>
          </label>
        )}
        {kind === "squad" && (
          <label>
            {tr("Team size including you")}{" "}
            <input
              type="number"
              required
              min="2"
              max="25"
              name="capacity"
              defaultValue={4}
            />
          </label>
        )}
        {kind === "market" && ["Rent", "Sell"].includes(cat) && (
          <label>
            {cat === "Rent" ? "Price per day (₹)" : "Price (₹)"}
            <input type="number" name="price" min="1" max="10000000" required />
          </label>
        )}
        {kind === "poll" ? (
          <>
            <small>
              Anonymous to members · Closes in 7 days. Votes are linked to
              accounts on the server.
            </small>
            {[1, 2, 3, 4].map((n) => (
              <input
                aria-label={"Choice " + n}
                placeholder={"Choice " + n + (n > 2 ? " (optional)" : "")}
                name="option"
                maxLength={80}
                required={n < 3}
                key={n}
              />
            ))}
          </>
        ) : kind === "story" ? (
          <small>
            Visible to campus members for 24 hours. They can take screenshots.
          </small>
        ) : (
          <label>
            {tr("Details")}{" "}
            <textarea
              required
              name="body"
              maxLength={2200}
              placeholder={
                kind === "study"
                  ? "Add your notes or describe the resource…"
                  : tr("What should people know?")
              }
            />
          </label>
        )}
        {kind === "place" && (
          <>
            <small>Use coordinates for a precise directions link.</small>
            <label>
              Latitude
              <input
                name="lat"
                type="number"
                min="-90"
                max="90"
                step="any"
                required
              />
            </label>
            <label>
              Longitude
              <input
                name="lng"
                type="number"
                min="-180"
                max="180"
                step="any"
                required
              />
            </label>
          </>
        )}
        {["study", "opportunity"].includes(kind) && (
          <label>
            {kind === "study" ? "Resource" : "Application"} link · optional
            <input
              type="url"
              name="link"
              placeholder="https://"
              pattern="https://.+"
              maxLength={1500}
            />
          </label>
        )}
        {["study", "market", "story", "opportunity"].includes(kind) && (
          <label>
            {kind === "study" ? "PDF or photo" : tr("Photo")} · optional, up to
            4 MB
            <input
              name="asset"
              accept={
                "image/jpeg,image/png,image/webp" +
                (kind === "study" ? ",application/pdf" : "")
              }
              type="file"
              onChange={(e) => {
                const file = e.currentTarget.files?.[0];
                P(
                  file?.type.startsWith("image/")
                    ? URL.createObjectURL(file)
                    : "",
                );
              }}
            />
            {preview && (
              <img className="assetPreview" src={preview} alt="Preview" />
            )}
          </label>
        )}
        {kind === "room" && (
          <small>
            Members can join for eight hours. You can end the room early.
          </small>
        )}
        {err && <p role="alert">{err}</p>}
        <button className="primary" disabled={busy}>
          {busy ? tr("Publishing…") : tr("Publish")}
          <ArrowRight />
        </button>
      </form>
    </Sheet>
  );
}
type Line = { id: number; uid: number; body: string; created: string };
export function Chat({
  item,
  ctx,
  close,
}: {
  item: Item;
  ctx: Props;
  close: () => void;
}) {
  const { me, people = [] } = ctx.data;
  const [messages, set] = useState<Line[]>([]),
    [err, E] = useState(""),
    [busy, B] = useState(false);
  const list = useRef<HTMLDivElement>(null),
    seq = useRef(0);
  const room = item.kind === "room";
  async function load() {
    const n = ++seq.current;
    try {
      const lines = await api<Line[]>("hub/chat/" + item.id);
      if (seq.current === n) set(lines);
    } catch {
      E("Unable to load chat. Check access and reopen this conversation.");
    }
  }
  useEffect(() => {
    void load();
    const interval = setInterval(() => {
      if (!document.hidden) void load();
    }, 2800);
    return () => clearInterval(interval);
  }, [item.id]);
  useEffect(() => {
    const l = list.current;
    if (l) l.scrollTop = l.scrollHeight;
  }, [messages.at(-1)?.id]);
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget;
    B(true);
    E("");
    try {
      await api("hub/say", {
        item: item.id,
        body: new FormData(f).get("body"),
      });
      celebrate();
      f.reset();
      await load();
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  return (
    <Sheet close={close} title={item.title} wide>
      <div className="chatPanel">
        <small>
          {room ? <Radio /> : <LockKeyhole />}
          {room
            ? "Open campus room · Text and voice"
            : "Private squad · " +
              [item.uid, ...item.members]
                .map((u) => people.find((p) => p.id === u)?.name || "Member")
                .join(", ")}
        </small>
        {room && <Voice item={item.id} people={people} />}
        <div ref={list} className="chatList">
          {!messages.length && <p>Start the conversation.</p>}
          {messages.map((m) => (
            <div key={m.id} className={m.uid === me.id ? "own" : ""}>
              <small>
                {people.find((p) => p.id === m.uid)?.name || "Member"} ·{" "}
                {age(m.created)}
                {m.uid !== me.id && (
                  <button
                    aria-label="Report chat message"
                    onClick={async () => {
                      if (await report("chat", m.id)) E("Sent to moderators.");
                    }}
                  >
                    <Flag />
                  </button>
                )}
              </small>
              {m.body}
            </div>
          ))}
        </div>
        {err && <p role="status">{err}</p>}
        <form className="chatInput" onSubmit={send}>
          <input
            placeholder={tr("Write a message…")}
            aria-label={tr("Chat message")}
            name="body"
            maxLength={1400}
            required
            autoComplete="off"
          />
          <button
            className="primary"
            disabled={busy}
            aria-label="Send to group"
          >
            <Send />
          </button>
        </form>
      </div>
    </Sheet>
  );
}
export function Recovery({
  colleges,
  college,
  chooseCollege,
  close,
  finish,
}: {
  close: () => void;
  finish: () => void;
  colleges: College[];
  college: string;
  chooseCollege: (s: string) => void;
}) {
  const [busy, B] = useState(false),
    [msg, M] = useState(""),
    [sent, S] = useState(false),
    [email, set] = useState("");
  return (
    <Sheet close={close} title={tr("Reset password")}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.currentTarget));
          B(true);
          try {
            if (sent) {
              await api("recover", f);
              finish();
            } else {
              await api("code", { college, email, purpose: "recover" });
              S(true);
              M(
                "If that account exists, enter the code emailed to you. It expires in 10 minutes.",
              );
            }
          } catch (e) {
            M((e as Error).message);
          } finally {
            B(false);
          }
        }}
      >
        <CollegeField
          colleges={colleges}
          value={college}
          choose={chooseCollege}
          locked={sent}
        />
        <label>
          {tr("Campus email")}{" "}
          <input
            name="email"
            type="email"
            required
            value={email}
            readOnly={sent}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        {sent && (
          <>
            <label>
              {tr("Verification code")}{" "}
              <input
                name="code"
                inputMode="numeric"
                required
                pattern="[0-9]{6}"
                autoComplete="one-time-code"
              />
            </label>
            <label>
              {tr("New password")}{" "}
              <input
                name="password"
                type="password"
                minLength={8}
                maxLength={128}
                required
                autoComplete="new-password"
              />
            </label>
          </>
        )}
        {msg && <p role="status">{msg}</p>}
        <button className="primary" disabled={busy}>
          {sent ? tr("Reset password") : tr("Send reset code")}
        </button>
      </form>
    </Sheet>
  );
}
