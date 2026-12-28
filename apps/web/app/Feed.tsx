"use client";
import { CampusImage } from "./CampusImage";
import { tr } from "./languages";
import { useEffect, useState, useRef } from "react";
import {
  GraduationCap,
  BadgeCheck,
  ArrowUpRight,
  Bookmark,
  ChevronDown,
  EyeOff,
  Flag,
  Ghost,
  Heart,
  Image as Photo,
  MessageCircle,
  MessageSquareText,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
  Quote,
  Globe2,
  LockKeyhole,
} from "lucide-react";
import { age, Post, Group, Mode, Run, Member } from "./types";
const choices = [
  ["message", "Message", MessageSquareText],
  ["photo", "Photo", Photo],
  ["opinion", "Opinion", Quote],
  ["confession", "Confession", Ghost],
] as const;
export function Avatar({ user }: { user?: Member }) {
  return user?.avatar ? (
    <CampusImage
      className="portrait"
      src={"/api/media/avatar/" + user.id}
      alt=""
    />
  ) : (
    <span className="portrait" aria-hidden="true">
      {user ? (
        user.name
          .split(/\s+/)
          .slice(0, 2)
          .map((n) => n[0])
          .join("")
          .toUpperCase()
      ) : (
        <Ghost />
      )}
    </span>
  );
}
export function PostFields({
  mode,
  setMode,
  me,
  group,
  demo,
}: {
  mode: Mode;
  setMode: (value: Mode) => void;
  me: Member;
  group?: Group;
  demo: boolean;
}) {
  const [draft, write] = useState(""),
    [image, setImage] = useState("");
  const file = useRef<HTMLInputElement>(null);
  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image);
    },
    [image],
  );
  const secret = mode === "confession";
  function change(next: Mode) {
    if (next === mode) return;
    if (
      secret &&
      draft &&
      !confirm("Switching modes will clear your anonymous draft. Continue?")
    )
      return;
    if (secret) write("");
    if (next === "confession") setImage("");
    setMode(next);
  }
  return (
    <>
      <div className="formats" role="group" aria-label="Post type">
        {choices.map(
          ([type, name, Icon]) =>
            (!group || type !== "confession") && (
              <button
                key={type}
                type="button"
                className={type}
                aria-pressed={mode === type}
                onClick={() => change(type)}
              >
                <Icon />
                {tr(name)}
              </button>
            ),
        )}
      </div>
      <div className={"byline " + mode}>
        <Avatar user={secret ? undefined : me} />
        <div>
          <b>{secret ? tr("Anonymous") : me.name}</b>
          <span>
            <Globe2 />
            {group?.name || "Campus Buzz"} · All members
          </span>
        </div>
      </div>
      {secret && (
        <div className="privacy">
          <LockKeyhole />
          <div>
            <b>{tr("Your name stays hidden from members.")}</b>{" "}
            {tr(
              "Confessions and replies are anonymous in the feed. The server keeps an account link for moderation. Skip names and identifying details.",
            )}{" "}
            {demo && (
              <strong>{tr("Shared demo. Use fictional details only.")}</strong>
            )}
          </div>
        </div>
      )}
      <input
        type="hidden"
        name="kind"
        value={mode === "photo" ? "message" : mode}
      />
      <div className="writing">
        <textarea
          aria-label={tr("Post text")}
          name="body"
          maxLength={2000}
          required={secret || mode === "opinion" || !image}
          value={draft}
          onChange={(e) => write(e.target.value)}
          placeholder={tr(
            {
              message: "What’s happening on campus?",
              opinion: "What’s your take? Start a discussion…",
              photo: "Add a caption (optional)",
              confession: "Something you’ve wanted to say…",
            }[mode],
          )}
        />
        <small>{draft.length} / 2000</small>
      </div>
      {!secret && (
        <>
          {image && (
            <div className="previewPhoto">
              <img src={image} alt="Selected photo" />
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => {
                  if (file.current) file.current.value = "";
                  setImage("");
                }}
              >
                <X />
              </button>
            </div>
          )}
          <label className="dropPhoto">
            <Photo />
            {image
              ? "Change photo"
              : mode === "photo"
                ? "Choose a photo"
                : tr("Add a photo")}
            <span>JPG, PNG, WebP · 4 MB</span>
            <input
              ref={file}
              type="file"
              name="photo"
              aria-label={tr("Photo")}
              accept="image/jpeg,image/png,image/webp"
              required={mode === "photo"}
              onChange={(e) => {
                const f = e.target.files?.[0];
                setImage(f ? URL.createObjectURL(f) : "");
              }}
            />
          </label>
        </>
      )}
    </>
  );
}
function Story({
  p,
  people,
  group,
  run,
  busy,
  profile,
}: {
  p: Post;
  people: Member[];
  group?: Group;
  run: Run;
  busy: boolean;
  profile: (id: number) => void;
}) {
  const [open, toggle] = useState(false);
  const secret = p.kind === "confession",
    like = p.flags.includes("like"),
    saved = p.flags.includes("save");
  const user = secret ? undefined : people.find((u) => u.id === p.uid);
  const action = (kind: string) =>
    run("action", { kind, id: p.id, remove: p.flags.includes(kind) });
  if (p.flags.includes("report"))
    return (
      <article className="reported">
        <Flag />
        {tr("Reported and hidden")}{" "}
        <button disabled={busy} onClick={() => action("report")}>
          {tr("Undo")}{" "}
        </button>
      </article>
    );
  return (
    <article className={"story " + p.kind} id={"buzz-" + p.id}>
      <div className="byline">
        <Avatar user={user} />
        <div>
          <b>
            {!user ? (
              tr("Anonymous")
            ) : (
              <button onClick={() => profile(user.id)}>
                {user.name}
                {user.verified && (
                  <BadgeCheck
                    className="verified"
                    aria-label="Email verified"
                  />
                )}
              </button>
            )}
            {p.mine && " (you)"}
          </b>
          <span>
            <time
              dateTime={p.created}
              title={new Date(p.created).toLocaleString()}
            >
              {age(p.created)}
            </time>{" "}
            · {group?.name || "Campus Buzz"}
          </span>
        </div>
        {secret ? (
          <small className="kind">
            <Ghost />
            {tr("Confession")}{" "}
          </small>
        ) : p.kind === "opinion" ? (
          <small className="kind">
            <Quote />
            {tr("Opinion")}{" "}
          </small>
        ) : null}
      </div>
      {p.body && <p>{p.body}</p>}
      {p.photo && (
        <CampusImage
          loading="lazy"
          className="postPhoto"
          alt="Post attachment"
          src={"/api/media/post/" + p.id}
        />
      )}
      <div className="storyActions">
        <button
          aria-label="like"
          title={like ? "Unlike" : "Like"}
          className="like"
          disabled={busy}
          aria-pressed={like}
          onClick={() => action("like")}
        >
          <Heart fill={like ? "currentColor" : "none"} />
          {p.likes || "Like"}
        </button>
        <button
          aria-label="Comments"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          <MessageCircle />
          {p.replies?.length || "Reply"}
        </button>
        <button
          aria-label="save"
          title={saved ? "Remove bookmark" : "Bookmark"}
          aria-pressed={saved}
          disabled={busy}
          onClick={() => action("save")}
        >
          <Bookmark fill={saved ? "currentColor" : "none"} />
        </button>
        {p.mine ? (
          <button
            title="Delete post"
            aria-label="Delete post"
            disabled={busy}
            onClick={() =>
              confirm("Delete this post and its replies?") &&
              run("delete", { id: p.id })
            }
          >
            <Trash2 />
          </button>
        ) : (
          <button
            title={tr("Report and hide")}
            aria-label="report"
            disabled={busy}
            onClick={() =>
              confirm("Report this post and hide it from your feed?") &&
              action("report")
            }
          >
            <Flag />
          </button>
        )}
      </div>
      {open && (
        <div className="discussion">
          {p.replies?.map((c, i) => (
            <div className="reply" key={i}>
              <b>
                {secret
                  ? c.author
                    ? tr("Anonymous · Author")
                    : tr("Anonymous")
                  : people.find((a) => a.id === c.uid)?.name}
              </b>
              <p>{c.body}</p>
            </div>
          ))}
          {secret && (
            <small>
              <EyeOff />
              {tr("Anonymous reply · Account kept for moderation")}{" "}
            </small>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget,
                body = String(new FormData(form).get("body")).trim();
              if (body) run("comment", { id: p.id, body }, () => form.reset());
            }}
          >
            <input
              required
              name="body"
              aria-label={tr("Reply")}
              maxLength={500}
              placeholder={
                secret ? tr("Reply anonymously…") : tr("Write a comment…")
              }
            />
            <button aria-label={tr("Send reply")} disabled={busy}>
              <Send />
            </button>
          </form>
        </div>
      )}
    </article>
  );
}
export function Feed({
  posts,
  people,
  groups,
  me,
  query,
  run,
  open,
  busy,
  home,
  refresh,
  profile,
  filter,
  setFilter,
}: {
  posts: Post[];
  people: Member[];
  groups: Group[];
  me: Member;
  query: string;
  run: Run;
  open: (type: Mode) => void;
  busy: boolean;
  home: boolean;
  refresh: () => void;
  profile: (id: number) => void;
  filter: string;
  setFilter: (f: string) => void;
}) {
  const [sort, order] = useState("Latest");
  const results = posts.filter((p) => {
    const by = people.find((u) => u.id === p.uid),
      group = groups.find((g) => g.id === p.gid);
    if (
      query &&
      ![by?.name, p.body, group?.name, p.kind]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    )
      return false;
    switch (filter) {
      case "Messages":
        return p.kind === "message" && !p.photo;
      case "Photos":
        return p.photo;
      case "Opinions":
        return p.kind === "opinion";
      case "Confessions":
        return p.kind === "confession";
      case "Following":
        return by?.following;
      case "Joined":
        return group?.joined;
      default:
        return true;
    }
  });
  const score = (p: Post) => p.likes + 2 * (p.replies?.length || 0);
  if (sort === "Popular" && home) results.sort((a, b) => score(b) - score(a));
  return (
    <>
      {home && (
        <>
          <div className="buzzHead">
            <div className="campusHeading">
              <small>
                <GraduationCap />
                {me.college}
              </small>
              <h2>{tr("Campus Buzz")}</h2>
            </div>
            <button
              className="sync"
              title={tr("Refresh feed")}
              aria-label={tr("Refresh feed")}
              disabled={busy}
              onClick={refresh}
            >
              <RefreshCw />
            </button>
            <label className="sort">
              {tr(sort)}
              <ChevronDown />
              <select
                aria-label={tr("Sort feed")}
                value={sort}
                onChange={(e) => order(e.target.value)}
              >
                <option value="Latest">{tr("Latest")}</option>
                <option value="Popular">{tr("Popular")}</option>
              </select>
            </label>
          </div>
          <div className="composer">
            <div className="prompt">
              <Avatar user={me} />
              <button onClick={() => open("message")}>
                {tr("What’s happening on campus?")}{" "}
              </button>
            </div>
            <div className="formats">
              {choices.map(([type, name, Icon]) => (
                <button onClick={() => open(type)} key={type} className={type}>
                  <Icon />
                  {tr(name)}
                </button>
              ))}
            </div>
          </div>
          <div className="tabs" aria-label="Filter feed">
            {[
              "All",
              "Photos",
              "Opinions",
              "Confessions",
              "Messages",
              "Following",
              "Joined",
            ].map((f) => (
              <button
                key={f}
                aria-pressed={f === filter}
                onClick={(e) => {
                  setFilter(f);
                  e.currentTarget.scrollIntoView({
                    block: "nearest",
                    inline: "nearest",
                  });
                }}
              >
                {tr(f)}
              </button>
            ))}
          </div>
        </>
      )}
      {!results.length && (
        <article className="empty">
          <MessageCircle />
          <h3>
            {query
              ? "No matching posts"
              : home
                ? "Nothing here yet"
                : "No posts here yet"}
          </h3>
          {home ? (
            <button
              onClick={() =>
                open(
                  filter === "Confessions"
                    ? "confession"
                    : filter === "Photos"
                      ? "photo"
                      : filter === "Opinions"
                        ? "opinion"
                        : "message",
                )
              }
            >
              {tr("Start a conversation")} <ArrowUpRight />
            </button>
          ) : (
            <p>Posts will appear here as you join discussions or save them.</p>
          )}
        </article>
      )}
      {results.map((p) => (
        <Story
          key={p.id}
          p={p}
          group={groups.find((g) => g.id === p.gid)}
          people={people}
          run={run}
          busy={busy}
          profile={profile}
        />
      ))}
    </>
  );
}
export function SidePanel({
  posts,
  open,
  jump,
}: {
  posts: Post[];
  open: (mode: Mode) => void;
  jump: (id: number) => void;
}) {
  const hot = posts
    .filter((p) => !p.flags.includes("report") && p.replies?.length)
    .sort(
      (a, b) =>
        (b.replies?.length || 0) - (a.replies?.length || 0) ||
        b.likes - a.likes,
    )
    .slice(0, 3);
  return (
    <div className="sidePanel">
      <div className="secretPanel">
        <svg className="nightGhost" viewBox="0 0 130 130" aria-hidden="true">
          <g fill="#ffe6a1">
            <path d="M16 37q3 12 10 13-7 1-10 12-1-11-10-12 9-1 10-13M98 9q2 12 10 13-8 1-10 12-2-11-10-12 8-1 10-13M113 80q2 8 7 9-5 1-7 8-2-7-7-8 5-1 7-9" />
          </g>
          <g transform="rotate(14 66 69)">
            <path
              d="M33 63a33 33 0 1 1 66 0v36q0 12-11 4l-8-6q-3-2-6 2l-5 6q-4 5-9-1l-6-7q-2-2-6 1l-9 6q-6 4-6-5Z"
              fill="#fff"
            />
            <g fill="#433189">
              <ellipse cx="53" cy="62" rx="4" ry="6" />
              <ellipse cx="76" cy="62" rx="4" ry="6" />
            </g>
            <path
              d="M60 69q5 6 10 0"
              stroke="#433189"
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M42 70h6m33 0h6"
              stroke="#ffa4c8"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </g>
        </svg>
        <Sparkles />
        <h3>{tr("Confessions")}</h3>
        <p>{tr("Share a thought without showing your name.")}</p>
        <button onClick={() => open("confession")}>
          {tr("Write a confession")} <ArrowUpRight />
        </button>
      </div>
      {hot.length > 0 && (
        <div className="trends">
          <h3>
            <TrendingUp />
            {tr("Trending now")}{" "}
          </h3>
          {hot.map((p) => (
            <button key={p.id} onClick={() => jump(p.id)}>
              <span>{p.body || "Photo discussion"}</span>
              <small>
                {p.replies?.length}{" "}
                {p.replies?.length === 1 ? "reply" : "replies"} · {p.likes}{" "}
                likes
              </small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
