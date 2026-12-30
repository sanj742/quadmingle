"use client";
import { tr, LanguagePicker, useLanguage } from "./languages";
import { useState, useEffect, useRef, FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Bell,
  Check,
  CalendarDays,
  LogOut,
  MessagesSquare,
  Moon,
  Plus,
  Search,
  Send,
  Sun,
  Users,
  UserRound,
  X,
  Zap,
  Compass,
  LayoutGrid,
  ShoppingBag,
  UsersRound,
  Sparkles,
  BadgeCheck,
  Flag,
  Settings2,
} from "lucide-react";
import { enablePhoneDownloads } from "./mobileFiles";
import { CollegeField } from "./CollegeField";
import { Hub } from "./Hub";
import { Recovery } from "./HubForms";
import { api, extra, report } from "./hubTypes";
import { Feedback, Credits, celebrate } from "./Feedback";
import { ManageButton } from "./Management";
import { ShieldCheck } from "lucide-react";
import Landing, { Brand, GroupCard } from "./Landing";
import Events from "./Events";
import { Avatar, Feed, PostFields, SidePanel } from "./Feed";
import {
  Member,
  Group,
  Mode,
  State,
  demoGroups,
  age,
  interests,
} from "./types";
const areas = [
  ["Campus Buzz", Zap],
  ["Explore", LayoutGrid],
  ["Find My Squad", UsersRound],
  ["Marketplace", ShoppingBag],
  ["Events", CalendarDays],
  ["Communities", Users],
  ["People", Compass],
  ["Messages", MessagesSquare],
  ["Bookmarks", Bookmark],
  ["Assistant", Sparkles],
  ["Profile", UserRound],
] as const;
const shortLabels = [
  "Buzz",
  "Explore",
  "Squads",
  "Market",
  "Events",
  "Groups",
  "People",
  "Chats",
  "Saved",
  "Assistant",
  "Profile",
];
function field(
  name: string,
  label: string,
  v = "",
  type = "text",
  required = false,
  max = 120,
) {
  return (
    <label>
      {tr(label)}
      <input
        name={name}
        type={type}
        required={required}
        defaultValue={v}
        maxLength={max}
        minLength={type === "password" ? 8 : undefined}
        autoComplete={type === "email" ? "email" : undefined}
      />
    </label>
  );
}
export default function Page() {
  const language = useLanguage();
  useEffect(enablePhoneDownloads, []);
  useEffect(() => {
    // Protect return visits even if the student has not signed in yet.
    if ("serviceWorker" in navigator)
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  const [recover, showRecover] = useState(false),
    [college, chooseCollege] = useState(""),
    [sent, codeSent] = useState(false);
  const [data, set] = useState<State>({ groups: demoGroups }),
    [tab, T] = useState("Campus Buzz"),
    [group, G] = useState(0),
    [modal, M] = useState(""),
    [mode, setMode] = useState<Mode>("message"),
    [query, Q] = useState(""),
    [filter, F] = useState("All"),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [dark, D] = useState(true),
    [mustChange, requestChange] = useState(false),
    [selected, I] = useState<string[]>([]),
    [contact, C] = useState(0),
    [edition, reset] = useState(0),
    [flash, announce] = useState("");
  const dialog = useRef<HTMLDialogElement>(null),
    seq = useRef(0),
    syncVersion = useRef("start"),
    lock = useRef(false),
    thread = useRef<HTMLDivElement>(null);
  const {
    groups,
    posts = [],
    people = [],
    me,
    alerts = [],
    messages = [],
  } = data;
  const chosen = groups.find((g) => g.id === group),
    person = people.find((p) => p.id === contact),
    home = tab === "Campus Buzz",
    setup = modal === "Set up administrator",
    register = modal === "Join QuadMingle" || setup,
    auth = register || modal === "Log in";
  const unread = messages.filter((m) => !m.seen && m.recipient === me?.id),
    updates = alerts.filter((a) => !a.seen);
  const [startup, setStartup] = useState<
    "starting" | "waiting" | "stopped" | "ready"
  >("starting");
  const [retry, setRetry] = useState(0);
  async function refresh(signal?: AbortSignal) {
    const n = ++seq.current;
    const r = await fetch("/api/state", {
      signal,
      cache: "no-store",
      headers: { "X-Quad-Sync": syncVersion.current },
    });
    if (n !== seq.current || r.status === 204) return;
    if (!r.ok)
      throw Object.assign(
        new Error("Unable to load campus. Refresh to try again."),
        { status: r.status },
      );
    const d: State = await r.json();
    if (n !== seq.current) return;
    setStartup("ready");
    syncVersion.current = r.headers.get("X-Quad-Sync") || "start";
    // The server never sends a delta across a login, logout, or privacy change.
    if (r.headers.get("X-Quad-Delta") === "1")
      set((prev) => ({ ...prev, ...d }));
    else set(d);
  }
  const reload = () =>
    refresh().catch(() => E("Unable to update. Refresh to retry."));
  // A sleeping database can take longer than the public page. Only retry this
  // initial read. Forms are always submitted by a deliberate user action.
  const ready = startup === "ready";
  useEffect(() => {
    if (ready) return;
    let disposed = false;
    let timer: number | undefined;
    let pending: AbortController | undefined;
    const delays = [3000, 6000, 10000, 15000, 20000, 25000];
    async function connect(attempt: number) {
      const controller = new AbortController();
      pending = controller;
      const timeout = window.setTimeout(() => controller.abort(), 22000);
      try {
        await refresh(controller.signal);
      } catch (error) {
        if (disposed) return;
        const status = (error as { status?: number })?.status;
        if (
          attempt >= delays.length ||
          (status && ![408, 500, 502, 503, 504].includes(status))
        ) {
          setStartup("stopped");
          return;
        }
        setStartup("waiting");
        timer = window.setTimeout(
          () => void connect(attempt + 1),
          delays[attempt],
        );
      } finally {
        window.clearTimeout(timeout);
      }
    }
    void connect(0);
    return () => {
      disposed = true;
      pending?.abort();
      window.clearTimeout(timer);
    };
  }, [ready, retry]);
  useEffect(() => {
    if (me && data.collegeId) {
      history.replaceState(history.state, "", "#campus/" + data.collegeId);
      document.title = me.college + " · QuadMingle";
    } else if (data.colleges) {
      document.title = "QuadMingle • Your Campus. Your Circle.";
      if (location.hash === "#admin" && !data.demo) M("Set up administrator");
      if (location.hash.startsWith("#campus/") || location.hash === "#admin")
        history.replaceState(
          history.state,
          "",
          location.pathname + location.search,
        );
    }
  }, [me?.id, data.collegeId, data.colleges?.length]);
  useEffect(() => {
    if (!me || busy || modal) return;
    let pending = false;
    const sync = () => {
      if (document.hidden || pending || lock.current) return;
      pending = true;
      void reload().finally(() => {
        pending = false;
      });
    };
    const id = window.setInterval(sync, tab === "Messages" ? 5000 : 30000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [me?.id, busy, modal, tab]);
  useEffect(() => {
    E("");
    codeSent(false);
    requestChange(false);
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => announce(""), 2600);
    return () => clearTimeout(id);
  }, [flash]);
  useEffect(() => {
    if (me && group && !chosen && tab === "Communities") {
      G(0);
      M("");
      announce("Community unavailable.");
    }
  }, [me?.id, group, chosen, tab]);
  useEffect(() => {
    if (tab === "Messages" && contact && thread.current) {
      thread.current.scrollTop = thread.current.scrollHeight;
      if (unread.some((m) => m.sender === contact))
        void run("read", { id: contact });
    }
  }, [tab, contact, messages[0]?.id]);
  async function run(op: string, body: object, done?: () => void) {
    if (lock.current) return;
    lock.current = true;
    B(true);
    E("");
    try {
      const r = await fetch("/api/" + op, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (op === "login" && r.status === 428) requestChange(true);
      if (!r.ok)
        throw Error(
          r.status === 429
            ? "Too many attempts. Please try again shortly."
            : await r.text(),
        );
      if (
        ["message", "comment", "post"].includes(op) ||
        (op === "profile" && "photo" in body && body.photo)
      )
        celebrate();
      await refresh();
      done?.();
    } catch (e) {
      E(e instanceof Error ? e.message : "Please try again.");
    } finally {
      B(false);
      lock.current = false;
    }
  }
  function go(t: string, gid = 0, uid = 0) {
    T(t);
    G(gid);
    C(uid);
    M("");
    Q("");
    F("All");
    E("");
    window.scrollTo(0, 0);
  }
  function enter(t: string) {
    if (data.demo) run("demo", {}, () => go(t));
    else M("Log in");
  }
  function theme() {
    D(!dark);
  }
  function open(mode: Mode) {
    setMode(mode);
    M("Create post");
  }
  function show(g: Group) {
    if (me) go("Communities", g.id);
    else {
      G(g.id);
      M("Community");
    }
  }
  function profile(id: number) {
    go("Profile", 0, id === me?.id ? 0 : id);
  }
  function jump(id: number) {
    if (!posts.some((p) => p.id === id)) {
      announce("This post is no longer in the recent feed.");
      return;
    }
    go("Campus Buzz");
    requestAnimationFrame(() => {
      const el = document.getElementById("buzz-" + id);
      el?.scrollIntoView({ block: "center" });
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        el?.animate(
          [
            { boxShadow: "0 0 0 3px #8578ff" },
            { boxShadow: "0 0 0 3px transparent" },
          ],
          { duration: 1600 },
        );
    });
  }
  function close() {
    if (!busy) {
      M("");
      if (!me) G(0);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (auth && !ready) return;
    const f = Object.fromEntries(new FormData(e.currentTarget));
    if (f.photo instanceof File) {
      const raw = f.photo;
      if (raw.size > 4194304) return E("Choose a photo smaller than 4 MB.");
      if (raw.size) {
        const reader = new FileReader();
        const value = await new Promise<string>((resolve) => {
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => resolve("");
          reader.readAsDataURL(raw);
        });
        if (!value) return E("Unable to read this photo.");
        f.photo = value;
      } else delete f.photo;
    }
    if (auth)
      run(register ? "register" : "login", f, () => {
        chooseCollege("");
        go(setup ? "Admin" : "Campus Buzz");
        if (register && !setup) {
          I([]);
          M("Your profile");
        }
      });
    else if (modal === "Your profile")
      run("profile", { ...f, interests: selected }, () =>
        M("Pick your interests"),
      );
    else if (modal === "Pick your interests" && me) {
      const { name, bio, course, skills, goal } = me;
      run(
        "profile",
        { name, bio, course, skills, goal, interests: selected },
        () => {
          go("Communities", group);
          announce("Your profile is ready");
        },
      );
    } else if (modal === "New community")
      run("group", f, () => {
        go("Communities");
        Q(String(f.name).trim());
        announce("Community created");
      });
    else if (modal === "Create post")
      run("post", { ...f, gid: group }, () => {
        reset((n) => n + 1);
        go(group ? "Communities" : "Campus Buzz", group);
        announce(mode === "confession" ? "Posted anonymously" : "Published");
      });
  }
  const search = (
    <label className="search">
      <Search />
      <input
        type="search"
        aria-label={
          home ? tr("Search campus posts") : tr("Search") + " " + tr(tab)
        }
        value={query}
        onChange={(e) => Q(e.target.value)}
        placeholder={
          home ? tr("Search campus posts") : tr("Search") + " " + tr(tab)
        }
      />
    </label>
  );
  const match = (p: Member) =>
    p.interests.filter((x) => me?.interests.includes(x)).length;
  const includes = (s: string) =>
    s.toLowerCase().includes(query.toLowerCase().trim());
  const peers = people
    .filter(
      (p) =>
        p.id !== me?.id &&
        includes(
          [p.name, p.college, p.course, p.skills, ...p.interests].join(" "),
        ),
    )
    .sort((a, b) => match(b) - match(a));
  const conversations = peers
    .slice()
    .sort(
      (a, b) =>
        (messages.find((m) => m.sender === b.id || m.recipient === b.id)?.id ||
          0) -
        (messages.find((m) => m.sender === a.id || m.recipient === a.id)?.id ||
          0),
    );
  const found = groups
    .filter((g) => includes(g.name + " " + g.topic))
    .sort(
      (a, b) =>
        Number(me?.interests.includes(b.topic)) -
        Number(me?.interests.includes(a.topic)),
    );
  const connectionNotice = (startup === "waiting" || startup === "stopped") && (
    <div role="status" className="connectionNotice">
      <span>
        {tr(
          startup === "waiting"
            ? "Connecting to campus. We'll retry automatically."
            : "Campus is unavailable. Check your connection.",
        )}
      </span>
      {startup === "stopped" && (
        <button
          type="button"
          onClick={() => {
            setStartup("waiting");
            setRetry((n) => n + 1);
          }}
        >
          {tr("Try again")}
        </button>
      )}
    </div>
  );
  const alert = err && (
    <div role="alert" className="error">
      {tr(err)}
      <button type="button" onClick={() => E("")} aria-label="Dismiss error">
        <X />
      </button>
    </div>
  );
  function memberCard(p: Member, full: boolean) {
    const mine = p.id === me?.id;
    return (
      <article className={"person " + (full ? "full" : "")} key={p.id}>
        <div className="row">
          <Avatar user={p} />
          <div className="personName">
            <button onClick={() => profile(p.id)}>
              {p.name}
              {p.verified && (
                <BadgeCheck className="verified" aria-label="Email verified" />
              )}
            </button>
            <span>{p.college || "QuadMingle"}</span>
          </div>
        </div>
        {full && (
          <p>
            {p.course}
            {p.course && " · "}
            {p.followers} followers
          </p>
        )}
        {p.bio && <p>{p.bio}</p>}
        {full && (
          <p>
            {p.skills} {p.goal}
          </p>
        )}
        {!mine && <small>{match(p)} shared interests</small>}
        <div className="pills">
          {p.interests.map((i) => (
            <span key={i}>{i}</span>
          ))}
        </div>
        <div className="row buttons">
          {mine ? (
            <>
              <button
                className="primary"
                onClick={() => {
                  I(p.interests);
                  M("Your profile");
                }}
              >
                {tr("Edit profile")}{" "}
              </button>
              <button className="outline" onClick={() => go("Settings")}>
                <Settings2 />
                {tr("Settings")}{" "}
              </button>
              <button
                className="outline"
                onClick={() => run("logout", {}, () => go("Campus Buzz"))}
              >
                {tr("Log out")}{" "}
              </button>
            </>
          ) : (
            <>
              <button
                className={p.following ? "outline" : "primary"}
                onClick={() => run("follow", { id: p.id, remove: p.following })}
              >
                {p.following ? tr("Unfollow") : tr("Follow")}
              </button>
              <button
                className="outline"
                onClick={() => go("Messages", 0, p.id)}
              >
                <MessagesSquare />
                {tr("Message")}{" "}
              </button>
              {full && (
                <>
                  <button
                    className="outline"
                    onClick={async () => {
                      if (await report("user", p.id)) announce("Report sent");
                    }}
                  >
                    {tr("Report")}{" "}
                  </button>
                  <button
                    className="danger"
                    onClick={() =>
                      confirm("Block this account and stop direct messages?") &&
                      run("hub/block", { target: p.id, remove: false }, () =>
                        go("People"),
                      )
                    }
                  >
                    {tr("Block")}{" "}
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </article>
    );
  }
  return (
    <div className={"root" + (dark ? " dark" : "") + (me ? " member" : "")}>
      <Feedback />
      {!modal && connectionNotice}
      {!modal && alert}
      {flash && (
        <div role="status" className="toast">
          <Check />
          {tr(flash)}
        </div>
      )}
      {!me ? (
        <Landing
          groups={groups}
          campus={
            data.colleges?.length === 1 ? data.colleges[0].name : undefined
          }
          demo={!!data.demo}
          enter={enter}
          modal={M}
          show={show}
          busy={busy}
          theme={theme}
          dark={dark}
        />
      ) : (
        <>
          <header>
            <div className="wrap spread">
              <Brand home={() => go("Campus Buzz")} />
              {home && search}
              <div className="tools">
                <div className="signedLang">
                  <LanguagePicker />
                </div>
                {data.demo && (
                  <button
                    className="demoTag"
                    title={tr("Exit demo")}
                    aria-label={tr("Exit demo")}
                    onClick={() => run("logout", {}, () => go("Campus Buzz"))}
                  >
                    <span>{tr("Demo")}</span>
                    <LogOut />
                  </button>
                )}
                <button onClick={theme} aria-label={tr("Change theme")}>
                  {dark ? <Sun /> : <Moon />}
                </button>
                <button
                  className="bell"
                  aria-label={tr("Notifications")}
                  onClick={() => go("Notifications")}
                >
                  <Bell />
                  {updates.length > 0 && <i />}
                </button>
                <button
                  className="primary"
                  aria-label={tr("Create")}
                  onClick={() => open("message")}
                  disabled={!!group && !chosen?.joined}
                >
                  <Plus />
                  <span>{tr("Create")}</span>
                </button>
                <button
                  className="topUser"
                  aria-label={tr("Open profile")}
                  onClick={() => go("Profile")}
                >
                  <Avatar user={me} />
                </button>
              </div>
            </div>
          </header>
          <main className={"wrap dashboard" + (home ? " buzz" : "")}>
            <aside>
              <button className="meCard" onClick={() => go("Profile")}>
                <Avatar user={me} />
                <div>
                  <b>{me.name}</b>
                  <span>{me.college || "View profile"}</span>
                </div>
              </button>
              {areas.map(([t, Icon], index) => (
                <button
                  key={t}
                  aria-label={tr(t)}
                  aria-current={tab === t ? "page" : undefined}
                  data-tab={t}
                  className={
                    tab === t ||
                    (t === "Explore" &&
                      !areas.some(([a]) => a === tab) &&
                      extra.includes(tab))
                      ? "active"
                      : ""
                  }
                  onClick={() => go(t)}
                >
                  <Icon />
                  <span>{tr(t)}</span>
                  <span className="shortLabel" aria-hidden="true">
                    {tr(shortLabels[index])}
                  </span>
                  {t === "Messages" && unread.length > 0 && (
                    <i>{unread.length}</i>
                  )}
                </button>
              ))}
              {data.admin && (
                <button
                  className={"ownerLink " + (tab === "Admin" ? "active" : "")}
                  onClick={() => go("Admin")}
                >
                  <ShieldCheck />
                  {tr("Admin")}
                </button>
              )}
              <section className="circles">
                <h4>{tr("My communities")}</h4>
                {groups
                  .filter((g) => g.joined)
                  .slice(0, 5)
                  .map((g) => (
                    <button key={g.id} onClick={() => show(g)}>
                      <img src={"/" + g.photo + ".jpg"} alt="" />
                      {g.name}
                    </button>
                  ))}
                <button className="accent" onClick={() => go("Communities")}>
                  <Plus />
                  {tr("Explore more")}{" "}
                </button>
              </section>
            </aside>
            <section className="mainContent">
              {home && (
                <div className="mobileShortcuts">
                  <button onClick={() => go("Find My Squad")}>
                    <UsersRound />
                    {tr("Find My Squad")}
                  </button>
                  {data.admin ? (
                    <button onClick={() => go("Admin")}>
                      <ShieldCheck />
                      {tr("Admin")}
                    </button>
                  ) : (
                    <button onClick={() => go("Marketplace")}>
                      <ShoppingBag />
                      {tr("Marketplace")}
                    </button>
                  )}
                </div>
              )}
              {home && search}
              {!home && !extra.includes(tab) && tab !== "Events" && (
                <div className="spread heading">
                  <div className="row">
                    {(group !== 0 || contact !== 0) && (
                      <button
                        className="circle"
                        aria-label="Back"
                        onClick={() => go(tab === "Profile" ? "People" : tab)}
                      >
                        <ArrowLeft />
                      </button>
                    )}
                    <h2>
                      {chosen?.name ||
                        (tab === "Profile" && person
                          ? tr("Member profile")
                          : tr(tab))}
                    </h2>
                  </div>
                  {chosen ? (
                    <button
                      className="outline"
                      onClick={() =>
                        run("join", { id: chosen.id, remove: chosen.joined })
                      }
                    >
                      {chosen.joined
                        ? tr("Leave community")
                        : tr("Join community")}
                    </button>
                  ) : tab === "Communities" ? (
                    <button
                      className="primary"
                      onClick={() => M("New community")}
                    >
                      <Plus />
                      {tr("New community")}{" "}
                    </button>
                  ) : tab === "Notifications" && updates.length > 0 ? (
                    <button className="accent" onClick={() => run("seen", {})}>
                      {tr("Mark all read")}{" "}
                    </button>
                  ) : null}
                </div>
              )}
              {(extra.includes(tab) || home || tab === "Bookmarks") && (
                <Hub
                  key={data.collegeId + ":" + tab + me.id}
                  tab={tab}
                  data={{ ...data, me }}
                  go={go}
                  reload={reload}
                  announce={announce}
                />
              )}
              {extra.includes(tab) ? null : tab === "Events" ? (
                <Events />
              ) : tab === "Notifications" ? (
                <>
                  {!alerts.length && (
                    <article>
                      Replies, likes and new followers will appear here.
                    </article>
                  )}
                  {alerts.map((a) => (
                    <button
                      className={"notice" + (a.seen ? "" : " fresh")}
                      key={a.id}
                      onClick={() =>
                        a.destination
                          ? go(a.destination)
                          : a.pid
                            ? jump(a.pid)
                            : a.actor && profile(a.actor)
                      }
                    >
                      <Avatar user={people.find((p) => p.id === a.actor)} />
                      <span>
                        <b>
                          {people.find((p) => p.id === a.actor)?.name ||
                            "Anonymous"}
                        </b>{" "}
                        {a.body}
                        <small>{age(a.created)}</small>
                      </span>
                      <ArrowRight />
                    </button>
                  ))}
                </>
              ) : tab === "Messages" ? (
                <>
                  <div className={"inbox" + (person ? " inside" : "")}>
                    <div className="contacts">
                      {search}
                      {!conversations.length && (
                        <p>{tr("No matching members yet.")}</p>
                      )}
                      {conversations.map((p) => {
                        const last = messages.find(
                          (m) => m.sender === p.id || m.recipient === p.id,
                        );
                        return (
                          <button
                            key={p.id}
                            className={p.id === contact ? "focus" : ""}
                            onClick={() => C(p.id)}
                          >
                            <Avatar user={p} />
                            <div>
                              <b>{p.name}</b>
                              <span>
                                {last?.body || "Start a conversation"}
                              </span>
                            </div>
                            {unread.some((m) => m.sender === p.id) && <i />}
                          </button>
                        );
                      })}
                    </div>
                    {person ? (
                      <div className="conversation">
                        <div className="byline">
                          <Avatar user={person} />
                          <button onClick={() => profile(person.id)}>
                            {person.name}
                          </button>
                        </div>
                        {data.demo && (
                          <small className="warning">
                            Demo profiles may be shared. Use sample messages
                            only.
                          </small>
                        )}
                        <div ref={thread} className="thread">
                          {messages
                            .filter(
                              (m) =>
                                m.sender === person.id ||
                                m.recipient === person.id,
                            )
                            .reverse()
                            .map((m) => (
                              <div
                                className={m.sender === me.id ? "mine" : ""}
                                key={m.id}
                              >
                                {m.body}
                                {m.sender !== me.id && (
                                  <button
                                    className="msgReport"
                                    aria-label="Report message"
                                    onClick={async () => {
                                      if (await report("message", m.id))
                                        announce("Report sent");
                                    }}
                                  >
                                    <Flag />
                                  </button>
                                )}
                                <span>
                                  {age(m.created)}
                                  {m.sender === me.id && m.seen
                                    ? " · Read"
                                    : ""}
                                </span>
                              </div>
                            ))}
                        </div>
                        <form
                          key={person.id}
                          className="send"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const form = e.currentTarget;
                            run(
                              "message",
                              {
                                id: person.id,
                                body: new FormData(form).get("body"),
                              },
                              () => form.reset(),
                            );
                          }}
                        >
                          <input
                            required
                            name="body"
                            maxLength={1500}
                            placeholder={tr("Write a message…")}
                            aria-label="Write a message"
                          />
                          <button
                            className="primary"
                            disabled={busy}
                            aria-label={tr("Send message")}
                          >
                            <Send />
                          </button>
                        </form>
                      </div>
                    ) : (
                      <div className="empty conversation">
                        <MessagesSquare />
                        <h3>{tr("Your inbox")}</h3>
                        <p>{tr("Select someone to start a conversation.")}</p>
                      </div>
                    )}
                  </div>
                </>
              ) : tab === "People" ? (
                <>
                  {search}
                  <div className="peopleHint">
                    <UsersRound />
                    {tr("People with shared interests appear first.")}
                  </div>
                  <div className="grid">
                    {peers.map((p) => memberCard(p, false))}
                  </div>
                  {!peers.length && (
                    <article>No other members match yet.</article>
                  )}
                </>
              ) : tab === "Profile" ? (
                <>
                  {memberCard(person || me, true)}
                  {!person && !data.guest && (
                    <article className="row buttons">
                      <a href="/api/export" download>
                        {tr("Export my data")}{" "}
                      </a>
                      <button
                        onClick={() =>
                          run("logout", { all: true }, () => go("Campus Buzz"))
                        }
                      >
                        {tr("Log out everywhere")}{" "}
                      </button>
                      <button
                        className="danger"
                        onClick={() =>
                          confirm(
                            "Permanently delete your account, posts, messages and hosted events?",
                          ) && run("erase", {}, () => go("Campus Buzz"))
                        }
                      >
                        {tr("Delete account")}{" "}
                      </button>
                    </article>
                  )}
                  <h3>{tr("Recent posts")}</h3>
                  {posts.filter((p) => p.uid === (person?.id || me.id))
                    .length === 0 && <p>{tr("No public posts yet.")}</p>}
                  {posts
                    .filter((p) => p.uid === (person?.id || me.id))
                    .map((p) => (
                      <button
                        key={p.id}
                        className="notice"
                        onClick={() => jump(p.id)}
                      >
                        <span>{p.body || "Photo post"}</span>
                        <ArrowRight />
                      </button>
                    ))}
                </>
              ) : tab === "Communities" && !group ? (
                <>
                  {search}
                  <div className="peopleHint">
                    <Users />
                    {tr("Matching interests first")}
                  </div>
                  <div className="grid">
                    {found.map((g) => (
                      <GroupCard
                        key={g.id}
                        g={g}
                        member
                        onClick={() => show(g)}
                      />
                    ))}
                  </div>
                  {!found.length && (
                    <article>
                      No matching communities. Create one to get started.
                    </article>
                  )}
                </>
              ) : (
                <>
                  {chosen && (
                    <div className="teamControls">
                      {(chosen.mine || data.admin) && (
                        <ManageButton
                          key={chosen.id}
                          team={chosen}
                          people={people}
                          admin={!!data.admin}
                          updated={reload}
                        />
                      )}
                      {chosen.joined && (
                        <button
                          className="primary"
                          onClick={() => open("message")}
                        >
                          {tr("Post in community")} <Plus />
                        </button>
                      )}
                    </div>
                  )}
                  <Feed
                    key={tab + "-" + group + "-" + edition}
                    posts={posts.filter(
                      (p) =>
                        (!group || p.gid === group) &&
                        (tab !== "Bookmarks" || p.flags.includes("save")),
                    )}
                    people={people}
                    groups={groups}
                    me={me}
                    query={query}
                    run={run}
                    open={open}
                    home={home}
                    refresh={reload}
                    busy={busy}
                    profile={profile}
                    filter={filter}
                    setFilter={F}
                  />
                </>
              )}
            </section>
            {home && <SidePanel posts={posts} open={open} jump={jump} />}
          </main>
        </>
      )}
      <Credits />
      {recover && (
        <Recovery
          colleges={data.colleges ?? []}
          college={college}
          chooseCollege={chooseCollege}
          close={() => showRecover(false)}
          finish={() => {
            showRecover(false);
            M("Log in");
            announce("Password updated");
          }}
        />
      )}
      <dialog
        ref={dialog}
        aria-labelledby="title"
        className={modal === "Create post" ? "postDialog" : ""}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        <div className="spread">
          <h2 id="title">
            {modal === "Community"
              ? chosen?.name
              : modal === "Create post" && mode === "confession"
                ? tr("New confession")
                : tr(modal)}
          </h2>
          <button disabled={busy} aria-label={tr("Close")} onClick={close}>
            <X />
          </button>
        </div>
        {modal === "Community" && chosen ? (
          <>
            <img className="cover" src={"/" + chosen.photo + ".jpg"} alt="" />
            <p>{chosen.topic} · Starter community</p>
            <button className="primary" onClick={() => M("Join QuadMingle")}>
              {tr("Join community")} <ArrowRight />
            </button>
          </>
        ) : (
          <form key={modal} onSubmit={submit}>
            {auth ? (
              <>
                {data.demo && (
                  <small className="warning">
                    {tr(
                      "Demo environment. Use a test email and a unique test password.",
                    )}{" "}
                  </small>
                )}
                <CollegeField
                  colleges={data.colleges ?? []}
                  value={college}
                  choose={(name) => {
                    chooseCollege(name);
                    codeSent(false);
                    E("");
                  }}
                  showDomains={register && data.mail}
                />
                {register && field("name", "Full name", "", "text", true, 60)}
                {setup && !data.mail && (
                  <label>
                    {tr("Private setup key")}
                    <input
                      name="setupKey"
                      type="password"
                      autoComplete="off"
                      minLength={32}
                      maxLength={256}
                      required
                    />
                  </label>
                )}
                {field(
                  "email",
                  data.mail ? "Campus email" : "Email",
                  "",
                  "email",
                  true,
                  254,
                )}
                {mustChange &&
                  !register &&
                  field(
                    "newPassword",
                    "New password",
                    "",
                    "password",
                    true,
                    128,
                  )}
                {register && data.mail && (
                  <>
                    <button
                      className="outline"
                      type="button"
                      disabled={busy}
                      onClick={async (e) => {
                        const email =
                          e.currentTarget.form?.querySelector<HTMLInputElement>(
                            "[name=email]",
                          );
                        if (!email?.reportValidity()) return;
                        E("");
                        B(true);
                        try {
                          await api("code", {
                            college,
                            email: email.value,
                            purpose: "register",
                          });
                          codeSent(true);
                        } catch (e) {
                          E((e as Error).message);
                        } finally {
                          B(false);
                        }
                      }}
                    >
                      {sent
                        ? tr("Resend verification code")
                        : tr("Send verification code")}
                    </button>
                    {sent && (
                      <small>
                        Check your inbox. The code expires in 10 minutes.
                      </small>
                    )}
                    <label>
                      {tr("Email verification code")}{" "}
                      <input
                        name="code"
                        autoComplete="one-time-code"
                        required
                        pattern="[0-9]{6}"
                        inputMode="numeric"
                      />
                    </label>
                  </>
                )}
                {!register && data.mail && (
                  <button
                    type="button"
                    className="accent"
                    onClick={() => {
                      M("");
                      showRecover(true);
                    }}
                  >
                    {tr("Forgot password?")}{" "}
                  </button>
                )}
                {field(
                  "password",
                  "Password · 8 characters minimum",
                  "",
                  "password",
                  true,
                  128,
                )}
                {register && (
                  <small className="joinTerms">
                    {tr("By joining, you accept our")}{" "}
                    <a className="accent" target="_blank" href="/terms.html">
                      {tr("Terms")}
                    </a>{" "}
                    {tr("and")}{" "}
                    <a className="accent" target="_blank" href="/privacy.html">
                      {tr("Privacy policy")}
                    </a>
                    {language === "hi"
                      ? " स्वीकार करते हैं।"
                      : language === "hi-Latn"
                        ? " accept karte hain."
                        : "."}
                  </small>
                )}
              </>
            ) : modal === "Your profile" ? (
              <>
                {field("name", "Name", me?.name, "text", true, 60)}
                <label>
                  Profile photo · up to 4 MB
                  <input
                    type="file"
                    name="photo"
                    accept="image/png,image/jpeg,image/webp"
                  />
                </label>
                <label>
                  {tr("College name")}
                  <input value={me?.college || ""} readOnly />
                </label>
                {field("course", "Course and graduation year", me?.course)}
                {field("bio", "Bio", me?.bio, "text", false, 300)}
                {field("skills", "Skills", me?.skills)}
                {field("goal", "Networking goals", me?.goal)}
              </>
            ) : modal === "Pick your interests" ? (
              <div className="pills">
                {interests.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={selected.includes(t)}
                    onClick={() =>
                      I(
                        selected.includes(t)
                          ? selected.filter((v) => v !== t)
                          : [...selected, t],
                      )
                    }
                  >
                    {selected.includes(t) && <Check />}
                    {tr(t)}
                  </button>
                ))}
              </div>
            ) : modal === "New community" ? (
              <>
                {field("name", "Community name", "", "text", true, 60)}
                {field("topic", "Interest", "", "text", true, 40)}
              </>
            ) : (
              me &&
              modal === "Create post" && (
                <PostFields
                  mode={mode}
                  setMode={setMode}
                  me={me}
                  demo={!!data.demo}
                  group={chosen}
                />
              )
            )}
            {connectionNotice}
            {alert}
            <button className="primary" disabled={busy || (auth && !ready)}>
              {busy
                ? tr("Saving…")
                : auth
                  ? setup
                    ? tr("Set up administrator")
                    : register
                      ? tr("Create account")
                      : tr("Log in")
                  : modal === "Your profile"
                    ? tr("Continue")
                    : modal === "Pick your interests"
                      ? tr("Discover communities")
                      : modal === "New community"
                        ? tr("Create community")
                        : mode === "confession"
                          ? tr("Post anonymously")
                          : tr("Publish")}{" "}
              <ArrowRight />
            </button>
            {auth && (
              <button
                type="button"
                onClick={() => M(register ? "Log in" : "Join QuadMingle")}
              >
                {register
                  ? tr("Already a member? Log in")
                  : tr("Create an account")}
              </button>
            )}
          </form>
        )}
      </dialog>
    </div>
  );
}
