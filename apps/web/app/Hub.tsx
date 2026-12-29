"use client";
import { tr, LanguagePicker } from "./languages";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  ArrowLeft,
  Plus,
  Trophy,
  GraduationCap,
  Sparkles,
  Settings2,
  ShieldCheck,
  Search,
  Bookmark,
  Users,
  Compass,
  CalendarDays,
  Send,
  Check,
  Star,
  MessageSquareText,
  BellRing,
  RotateCw,
  LayoutGrid,
  Layers,
  type LucideIcon,
} from "lucide-react";
import {
  api,
  type Snapshot,
  type Props,
  type Kind,
  type Item,
  type Action,
  kinds,
  getKind,
  titles,
} from "./hubTypes";
import { Avatar } from "./Feed";
import { Editor, verbs, Chat } from "./HubForms";
import { Card, Stories, glyphs } from "./Boards";
import { SoundControl } from "./Feedback";
import { Admin } from "./Admin";
import { Atlas } from "./Map";
const icons: Record<string, LucideIcon> = {
  Explore: LayoutGrid,
  Assistant: Sparkles,
  Leaderboard: Trophy,
  Alumni: GraduationCap,
  Settings: Settings2,
  Admin: ShieldCheck,
  Bookmarks: Bookmark,
  Communities: Users,
  People: Compass,
  Events: CalendarDays,
};
const descriptions: Record<string, string> = {
  Explore: "Your campus, all in one place.",
  "Find My Squad": "Meet your next teammate, trail partner or co-founder.",
  Marketplace: "Buy, rent or swap with people on campus.",
  Opportunities: "Internships, grants, referrals and freelance projects.",
  Polls: "See where your campus stands. Only you can see your vote.",
  "Study Hub": "Pass on your notes, study guides and past papers.",
  Assistant: "Discover opportunities and make plans around your interests.",
  "Campus Map": "Find campus spaces and see what’s happening there.",
  "Live Rooms": "Drop into a conversation by voice or text.",
  Alumni: "Connect with graduates open to conversation.",
  Leaderboard: "Recognition for sharing, hosting and helping.",
  Stories: "Campus moments that disappear after 24 hours.",
  Settings: "Manage your account and privacy.",
  Admin: "Manage accounts, communities and reports.",
};
const pages = [
  "Find My Squad",
  "Marketplace",
  "Opportunities",
  "Study Hub",
  "Polls",
  "Live Rooms",
  "Campus Map",
  "Alumni",
  "Leaderboard",
  "Assistant",
  "Stories",
  "Communities",
  "People",
  "Events",
  "Bookmarks",
  "Settings",
];
function Banner({
  tab,
  back,
  onAdd,
  kind,
}: {
  tab: string;
  back: () => void;
  onAdd?: () => void;
  kind?: Kind;
}) {
  const Icon = kind ? glyphs[kind] : icons[tab] || Layers;
  return (
    <div className={"hubBanner tone-" + (kind || tab)}>
      <div>
        {tab === "Explore" ? (
          <small>
            <Sparkles />
            QUADMINGLE
          </small>
        ) : (
          <button className="trail" onClick={back}>
            <ArrowLeft />
            {tr("Explore")}{" "}
          </button>
        )}
        <h2>{tr(tab)}</h2>
        <p>{tr(descriptions[tab])}</p>
        {onAdd && kind && (
          <button className="primary" onClick={onAdd}>
            <Plus />
            {tr(verbs[kind])}
          </button>
        )}
      </div>
      <div className="emblem" aria-hidden>
        <i />
        <i />
        <b>
          <Icon />
        </b>
        <Star fill="#ffd45e" />
        <Sparkles />
      </div>
    </div>
  );
}
function Assistant({ ctx, snapshot }: { ctx: Props; snapshot: Snapshot }) {
  const [query, Q] = useState(""),
    [phrase, P] = useState(""),
    [answer, A] = useState(""),
    [busy, B] = useState(false),
    [online, O] = useState(false);
  const { go, data } = ctx;
  const [events, eventsSet] = useState<
    { title: string; topic: string; venue: string; cancelled: boolean }[]
  >([]);
  useEffect(() => {
    api<typeof events>("events")
      .then(eventsSet)
      .catch(() => {});
  }, []);
  const entries = useMemo(
    () => [
      ...snapshot.items
        .filter((i) => !i.closed && i.kind !== "story")
        .map((i) => ({
          title: i.title,
          desc: i.body + " " + i.category + " " + i.kind,
          page: titles[i.kind],
        })),
      ...events
        .filter((e) => !e.cancelled)
        .map((e) => ({
          title: e.title,
          desc: e.topic + " " + e.venue,
          page: "Events",
        })),
      ...data.groups.map((g) => ({
        title: g.name,
        desc: g.topic,
        page: "Communities",
      })),
      ...pages.map((page) => ({
        title: page,
        desc: descriptions[page] || "",
        page,
      })),
    ],
    [snapshot.items, events, data.groups],
  );
  const tokenize = (s: string) =>
    s
      .toLowerCase()
      .replace(/teammates?|teams?|partners?|friends?/g, "squad")
      .replace(/jobs?|work|internships?/g, "opportunity")
      .replace(/concert|songs?|singing/g, "music")
      .replace(/buy|rent|sell|swap/g, "market")
      .replace(/hackathon|coding|programming/g, "code")
      .replace(/notes|exams?/g, "study")
      .split(/[^\p{L}\p{N}]+/u)
      .filter(
        (x) =>
          x.length >= 3 &&
          ![
            "can",
            "the",
            "for",
            "and",
            "with",
            "need",
            "want",
            "find",
            "how",
            "where",
            "you",
            "get",
            "join",
            "are",
            "who",
            "what",
            "show",
          ].includes(x),
      );
  const tokens = tokenize(phrase || data.me.interests.join(" ")),
    docs = entries.map(
      (e) => new Set(tokenize(e.title + " " + e.desc + " " + e.page)),
    );
  const ranked = entries
    .map((e, n) => ({
      ...e,
      score: tokens.reduce(
        (s, w) =>
          s +
          (docs[n].has(w)
            ? Math.log(1 + docs.length / docs.filter((d) => d.has(w)).length)
            : 0),
        0,
      ),
    }))
    .sort((a, b) => b.score - a.score)
    .filter((e) => !phrase || e.score)
    .slice(0, 6);
  async function ask(t: string) {
    const s = t.trim();
    P(s);
    Q(s);
    A("");
    if (s && online) {
      B(true);
      try {
        A(
          (await api<{ answer: string }>("hub/assistant", { question: s }))
            .answer,
        );
      } catch (e) {
        A((e as Error).message);
      } finally {
        B(false);
      }
    }
  }
  return (
    <article className="companion">
      <h3>What would you like to do, {data.me.name.split(" ")[0]}?</h3>
      <form
        className="chatInput"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(query);
        }}
      >
        <input
          value={query}
          onChange={(e) => Q(e.target.value)}
          placeholder="Find me a coding squad…"
          aria-label="Ask campus assistant"
          maxLength={380}
        />
        <button className="primary" aria-label="Ask" disabled={busy}>
          <Send />
        </button>
      </form>
      <div className="pills">
        {[
          "Find a coding team",
          "Music events",
          "Internships",
          "Study notes",
        ].map((t) => (
          <button key={t} disabled={busy} onClick={() => ask(t)}>
            {t}
          </button>
        ))}
      </div>
      {snapshot.ai ? (
        <label className="aiConsent">
          <input
            type="checkbox"
            checked={online}
            onChange={(e) => O(e.target.checked)}
          />
          Use AI for this search. Sends your question and campus listing titles
          to OpenAI.
        </label>
      ) : (
        <small>
          Local recommendations · Searches campus content and your interests.
        </small>
      )}
      {busy ? <p>Looking for ideas…</p> : answer && <p>{answer}</p>}
      <h4>{phrase ? tr("Best matches") : tr("Suggested for you")}</h4>
      {!ranked.length && (
        <p>No matches yet. Try a subject or browse Explore.</p>
      )}
      {ranked.map((e, n) => (
        <button key={n} className="resultLine" onClick={() => go(e.page)}>
          <span>
            {e.title}
            <small>{e.page}</small>
          </span>
          <ChevronRight />
        </button>
      ))}
    </article>
  );
}
function Settings({
  ctx,
  snapshot,
  doIt,
}: {
  ctx: Props;
  snapshot: Snapshot;
  doIt: Action;
}) {
  const { go, data } = ctx;
  async function push() {
    try {
      if (!(
        "serviceWorker" in navigator &&
        "PushManager" in window &&
        "Notification" in window
      ))
        throw Error(
          "Use a supported HTTPS browser or add the app to your home screen.",
        );
      if (
        !snapshot.enabled &&
        (await Notification.requestPermission()) !== "granted"
      )
        throw Error("Allow notifications in your browser settings.");
      const sw = await navigator.serviceWorker.ready;
      const pm = sw.pushManager;
      let sub = await pm.getSubscription();
      if (snapshot.enabled) {
        await sub?.unsubscribe();
        sub = null;
      } else
        sub =
          sub ||
          (await pm.subscribe({
            userVisibleOnly: true,
            applicationServerKey: snapshot.pushKey,
          }));
      await doIt(
        "push",
        { sub: sub?.toJSON() || null },
        "Notification settings updated",
      );
    } catch (e) {
      alert((e as Error).message);
    }
  }
  return (
    <div className="settingsGrid">
      <article>
        <h3>{tr("Choose language")}</h3>
        <LanguagePicker full />
        <SoundControl />
      </article>
      <article>
        <h3>{tr("My profile")}</h3>
        <p>
          {data.me.verified
            ? data.demo
              ? tr("Verified demo profile")
              : tr("Campus email verified")
            : "Email verification is off for this installation."}
        </p>
        <button className="primary" onClick={() => go("Profile")}>
          {tr("Manage account")}{" "}
        </button>
      </article>
      <article>
        <h3>{tr("Notifications")}</h3>
        <p>
          {snapshot.pushKey
            ? "Get a discreet alert when a message or squad request arrives."
            : "In-app alerts are active. The host can enable web push with VAPID keys."}
        </p>
        <button
          className="outline"
          onClick={() => (snapshot.pushKey ? push() : go("Notifications"))}
        >
          <BellRing />
          {snapshot.pushKey
            ? snapshot.enabled
              ? tr("Disable push")
              : tr("Enable push")
            : tr("View activity")}
        </button>
      </article>
      <article>
        <h3>{tr("Alumni directory")}</h3>
        <p>
          Make yourself available for networking as a graduate. Alumni status is
          self-reported.
        </p>
        <button
          className="outline"
          onClick={() =>
            doIt("alumni", { enabled: !data.me.alumni }, "Directory updated")
          }
        >
          {data.me.alumni ? tr("Leave directory") : tr("Join as alumni")}
        </button>
      </article>
      <article>
        <h3>{tr("Blocked accounts")}</h3>
        <p>
          {snapshot.blocks.length
            ? "Selected members cannot message you."
            : "You haven’t blocked anyone."}
        </p>
        {snapshot.blocks.map((p) => (
          <div className="spread" key={p.id}>
            {p.name}
            <button
              className="accent"
              onClick={() =>
                doIt("block", { target: p.id, remove: true }, "Unblocked")
              }
            >
              {tr("Unblock")}{" "}
            </button>
          </div>
        ))}
      </article>
      <article>
        <h3>{tr("Privacy and safety")}</h3>
        <p>
          Confessions hide your identity from members. The server keeps the
          author link for moderation. Report content with the flag button.
        </p>
        <div className="row">
          <a className="accent" href="/privacy.html" target="_blank">
            {tr("Privacy")}{" "}
          </a>
          <a className="accent" href="/terms.html" target="_blank">
            {tr("Terms")}{" "}
          </a>
        </div>
      </article>
    </div>
  );
}
export function Hub(ctx: Props) {
  const { data, go, tab, announce } = ctx,
    { people = [], me } = data,
    kind = getKind(tab);
  const [snapshot, set] = useState<Snapshot>(),
    [error, E] = useState(""),
    [query, Q] = useState(""),
    [category, C] = useState("All"),
    [editor, edit] = useState<Kind>(),
    [room, R] = useState(0),
    [busy, B] = useState(false);
  const seq = useRef(0),
    lock = useRef(false);
  const load = useCallback(async () => {
    const n = ++seq.current;
    try {
      const d = await api<Snapshot>("hub");
      if (n === seq.current) set(d);
    } catch (e) {
      E((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void load();
    const interval = setInterval(() => {
      if (!document.hidden && !lock.current) void load();
    }, 22000);
    return () => {
      clearInterval(interval);
      seq.current++;
    };
  }, [load, me.id]);
  useEffect(() => {
    if ("serviceWorker" in navigator)
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  const doIt: Action = async (op, body, feedback, done) => {
    if (lock.current) return;
    lock.current = true;
    B(true);
    E("");
    try {
      await api("hub/" + op, body);
      await load();
      ctx.reload();
      if (feedback) announce(feedback);
      done?.();
    } catch (e) {
      E((e as Error).message);
    } finally {
      lock.current = false;
      B(false);
    }
  };
  const home = tab === "Campus Buzz",
    saved = tab === "Bookmarks";
  if (!snapshot)
    return error ? (
      <button onClick={load}>Retry</button>
    ) : (
      <div className="skeleton" aria-label="Loading campus" />
    );
  const { items, leaders } = snapshot;
  const current = items.find((i) => i.id === room);
  const overlay = (
    <>
      {editor && (
        <Editor
          kind={editor}
          demo={!!data.demo}
          close={() => edit(undefined)}
          finish={async (id) => {
            edit(undefined);
            await load();
            C("All");
            Q("");
            announce("Published");
            if (editor === "room") R(id);
          }}
        />
      )}
      {current && !current.closed && (
        <Chat item={current} close={() => R(0)} ctx={ctx} />
      )}
      {error && (
        <div className="hubError" role="alert">
          {error}
          <button onClick={() => E("")}>Dismiss</button>
        </div>
      )}
    </>
  );
  const stories = (
    <Stories
      ctx={{
        ...ctx,
        reload: () => {
          void load();
          ctx.reload();
        },
      }}
      items={items}
      add={() => edit("story")}
      doIt={doIt}
    />
  );
  if (home)
    return (
      <>
        {stories}
        {overlay}
      </>
    );
  const card = (i: Item) => (
    <Card
      key={i.id}
      i={i}
      ctx={{
        ...ctx,
        reload: () => {
          void load();
          ctx.reload();
        },
      }}
      doIt={doIt}
      chat={() => R(i.id)}
    />
  );
  if (saved)
    return (
      <>
        {items.some((i) => i.saved) && (
          <>
            <h3>{tr("Saved around campus")}</h3>
            <div className="boardGrid">
              {items.filter((i) => i.saved).map(card)}
            </div>
            <h3>{tr("Saved posts")}</h3>
          </>
        )}
        {overlay}
      </>
    );
  const match = (s: string) =>
    s.toLowerCase().includes(query.toLowerCase().trim());
  const all = items.filter((i) => i.kind === kind);
  const cats = Array.from(new Set(all.map((i) => i.category).filter(Boolean)));
  const filtered = all.filter(
    (i) =>
      match([i.title, i.body, i.category].join(" ")) &&
      (category === "All" ||
        category === i.category ||
        (category === "Mine" && (i.uid === me.id || i.status))),
  );
  const actions = data.admin || data.guest ? ["Admin", ...pages] : pages;
  const extraPages = actions.filter((t) =>
    match(
      t +
        " " +
        tr(t) +
        " " +
        tr(descriptions[t] || "") +
        " " +
        (descriptions[t] || ""),
    ),
  );
  const list = (
    tab === "Alumni"
      ? people.filter((p) => p.alumni)
      : leaders.map((l) => people.find((p) => p.id === l.id)).filter((p) => !!p)
  ).filter((p) => match(p.name + " " + p.skills + " " + p.course));
  return (
    <section className="hub" aria-busy={busy}>
      <Banner
        tab={tab}
        kind={kind}
        back={() => go("Explore")}
        onAdd={
          kind && (kind !== "place" || data.admin || data.guest)
            ? () => edit(kind)
            : undefined
        }
      />
      {tab === "Explore" || (kind && kind !== "story") || tab === "Alumni" ? (
        <div className="boardFilters">
          <label className="search">
            <Search />
            <input
              type="search"
              aria-label={tr("Search") + " " + tr(tab)}
              placeholder={
                tab === "Explore"
                  ? tr("Search campus tools")
                  : tr("Search") + " " + tr(tab)
              }
              value={query}
              onChange={(e) => Q(e.target.value)}
            />
          </label>
          {kind && (
            <>
              <select
                value={category}
                onChange={(e) => C(e.target.value)}
                aria-label="Filter"
              >
                <option value="All">{tr("All")}</option>
                <option value="Mine">{tr("Mine")}</option>
                {cats.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <button className="circle" aria-label="Refresh" onClick={load}>
                <RotateCw />
              </button>
            </>
          )}
        </div>
      ) : null}
      {tab === "Explore" ? (
        <div className="toolGrid">
          {extraPages.map((t) => {
            const k = getKind(t),
              Icon = k ? glyphs[k] : icons[t] || Layers;
            return (
              <button
                key={t}
                className={"tool tone-" + (k || t)}
                onClick={() => go(t)}
              >
                <i>
                  <Icon />
                </i>
                <span>
                  {tr(t)}
                  {k && (
                    <small>
                      {items.filter((i) => i.kind === k && !i.closed).length}{" "}
                      {tr("active")}{" "}
                    </small>
                  )}
                </span>
                <ChevronRight />
              </button>
            );
          })}
          {!extraPages.length && <p>No tools match that search.</p>}
        </div>
      ) : tab === "Settings" ? (
        <Settings ctx={ctx} snapshot={snapshot} doIt={doIt} />
      ) : tab === "Assistant" ? (
        <Assistant ctx={ctx} snapshot={snapshot} />
      ) : tab === "Admin" ? (
        <Admin people={people} reload={ctx.reload} />
      ) : tab === "Campus Map" ? (
        <Atlas items={filtered} ctx={ctx} doIt={doIt} />
      ) : tab === "Stories" ? (
        <>
          {stories}
          <p>Shared with campus members for 24 hours.</p>
        </>
      ) : tab === "Leaderboard" || tab === "Alumni" ? (
        <>
          {tab === "Leaderboard" ? (
            <p>
              8 points for hosting, 5 for study resources, opportunities or
              squads, 3 for public posts and 1 per like from others. Confessions
              are excluded.
            </p>
          ) : (
            <button className="outline" onClick={() => go("Settings")}>
              {tr("Manage alumni status")}{" "}
            </button>
          )}
          <article className="rankList">
            {list.map((p, n) => {
              const points = leaders.find((l) => l.id === p.id)?.points || 0;
              return (
                <button
                  className="resultLine"
                  key={p.id}
                  onClick={() => go("Profile", 0, p.id === me.id ? 0 : p.id)}
                >
                  {tab === "Leaderboard" && <b>{n + 1}</b>}
                  <Avatar user={p} />
                  <span>
                    {p.name}
                    <small>
                      {tab === "Leaderboard"
                        ? points >= 30
                          ? "Campus champion"
                          : points >= 10
                            ? "Contributor"
                            : points > 0
                              ? "Rising star"
                              : "New member"
                        : p.skills || p.goal || p.course || "Alumni member"}
                    </small>
                  </span>
                  {tab === "Leaderboard" ? (
                    <strong>{points} pts</strong>
                  ) : (
                    <MessageSquareText />
                  )}
                </button>
              );
            })}
            {!list.length && <p>No members found.</p>}
          </article>
        </>
      ) : (
        <>
          {kind === "market" && (
            <p className="safetyNote">
              {tr(
                "Arrange exchanges in a public place. Check the item before paying.",
              )}{" "}
            </p>
          )}
          <div className="boardGrid">{filtered.map(card)}</div>
          {!filtered.length && (
            <article className="emptyHub">
              {all.length
                ? "No matches. Try another filter."
                : "Be the first to share something here."}
            </article>
          )}
        </>
      )}
      {overlay}
    </section>
  );
}
