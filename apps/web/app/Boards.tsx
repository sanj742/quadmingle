"use client";
import { CampusImage } from "./CampusImage";
import { tr } from "./languages";
import { useState, useEffect } from "react";
import {
  Bookmark,
  Trash2,
  Flag,
  BadgeCheck,
  MessagesSquare,
  ArrowUpRight,
  FileText,
  Check,
  ChevronRight,
  ChevronLeft,
  Mic,
  MapPin,
  Users,
  Clock,
  ShoppingBag,
  BookOpen,
  Briefcase,
  Vote,
  Radio,
} from "lucide-react";
import { Avatar } from "./Feed";
import { age } from "./types";
import { asset, report, type Item, type Props, type Action } from "./hubTypes";
import { Sheet } from "./HubForms";
export const glyphs = {
  squad: Users,
  market: ShoppingBag,
  opportunity: Briefcase,
  study: BookOpen,
  story: Clock,
  room: Radio,
  place: MapPin,
  poll: Vote,
};
export function Card({
  i,
  ctx,
  doIt,
  chat,
}: {
  i: Item;
  ctx: Props;
  doIt: Action;
  chat: () => void;
}) {
  const { data, go } = ctx,
    { people = [], me } = data;
  const own = me.id === i.uid,
    person = (id: number) => people.find((p) => p.id === id),
    user = person(i.uid);
  const act = (name: string, feedback?: string, extra?: object) =>
    doIt(name, { item: i.id, ...extra }, feedback);
  const other = !own && !!user;
  const done = i.closed,
    market = i.kind === "market",
    squad = i.kind === "squad",
    room = i.kind === "room",
    poll = i.kind === "poll";
  const joined = own || i.status === "accepted";
  const total = Object.values(i.votes || {}).reduce((a, b) => a + b, 0);
  const seats = i.capacity - i.members.length - 1,
    Icon = glyphs[i.kind];
  const [view, V] = useState(false);
  return (
    <article className={"boardCard bc-" + i.kind}>
      {i.mime === "image/webp" && (
        <button
          className="boardImage"
          onClick={() => V(true)}
          aria-label="View photo"
        >
          <CampusImage loading="lazy" src={asset(i.id)} alt={i.title} />
        </button>
      )}
      {view && (
        <Sheet title={i.title} close={() => V(false)} wide>
          <CampusImage
            className="assetPreview"
            src={asset(i.id)}
            alt={i.title}
          />
        </Sheet>
      )}
      <div className="inner">
        <div className="spread">
          <small className="tag">
            <Icon />
            {i.category || (poll ? "Anonymous vote" : "Campus")}
          </small>
          {done ? (
            <small>{tr("Closed")}</small>
          ) : squad ? (
            <small>{seats ? seats + " open" : tr("Full")}</small>
          ) : room ? (
            <small className="liveDot">{tr("Live")}</small>
          ) : market ? (
            <b>
              {i.price
                ? "₹" +
                  i.price.toLocaleString("en-IN") +
                  (i.category === "Rent" ? " / day" : "")
                : i.category}
            </b>
          ) : (
            <small>{age(i.created)}</small>
          )}
        </div>
        <h3>{i.title}</h3>
        {i.body && <p className="boardText">{i.body}</p>}
        {poll && (
          <div className="choices">
            {i.options.map((o, n) => {
              const pc = Math.round(((i.votes?.[n] || 0) * 100) / (total || 1));
              return (
                <button
                  key={n}
                  aria-pressed={i.vote === n}
                  disabled={done}
                  onClick={() => act("vote", "Vote recorded", { choice: n })}
                >
                  <i style={{ width: pc + "%" }} />
                  <span>
                    {i.vote === n && <Check />}
                    {o}
                  </span>
                  <b>{pc}%</b>
                </button>
              );
            })}
            <small>
              {total} votes ·{" "}
              {done
                ? tr("Final result")
                : "Closes " + new Date(i.expires!).toLocaleDateString()}
            </small>
          </div>
        )}
        {squad && (
          <div className="row team">
            <div>
              {[i.uid, ...i.members].slice(0, 5).map((u) => (
                <Avatar user={person(u)} key={u} />
              ))}
            </div>
            {1 + i.members.length} / {i.capacity} {tr("members")}{" "}
          </div>
        )}
        {squad &&
          own &&
          !done &&
          i.requests.map((u) => (
            <div key={u} className="request">
              <button onClick={() => go("Profile", 0, u)}>
                <Avatar user={person(u)} />
                {person(u)?.name}
              </button>
              <div className="row">
                <button
                  className="accent"
                  onClick={() =>
                    act("decide", "Member accepted", {
                      target: u,
                      approve: true,
                    })
                  }
                >
                  {tr("Accept")}{" "}
                </button>
                <button
                  onClick={() =>
                    act("decide", "Request declined", {
                      target: u,
                      approve: false,
                    })
                  }
                >
                  {tr("Decline")}{" "}
                </button>
              </div>
            </div>
          ))}
        <div className="cardBottom">
          <div className="row cardButtons">
            {squad &&
              !done &&
              (joined ? (
                <button className="primary" onClick={chat}>
                  <MessagesSquare />
                  {tr("Squad chat")}{" "}
                </button>
              ) : i.status !== "pending" ? (
                <button
                  className="primary"
                  disabled={!seats}
                  onClick={() => act("apply", "Request sent")}
                >
                  {seats ? tr("Request to join") : tr("Squad full")}
                </button>
              ) : null)}
            {squad && !own && i.status && !done && (
              <button
                className="outline"
                onClick={() => act("leave", "Left squad")}
              >
                {joined ? tr("Leave") : "Withdraw request"}
              </button>
            )}
            {room && !done && (
              <button className="primary" onClick={chat}>
                <Mic />
                {tr("Join room")}{" "}
              </button>
            )}
            {other && !done && !squad && !room && !poll && (
              <button
                className={i.link ? "outline" : "primary"}
                onClick={() => go("Messages", 0, i.uid)}
              >
                <MessagesSquare />
                {market ? tr("Message owner") : tr("Message")}
              </button>
            )}
            {i.link && !done && (
              <a
                href={i.link}
                target="_blank"
                rel="noopener noreferrer"
                className="primary"
              >
                {i.kind === "study" ? tr("Open resource") : tr("Apply")}
                <ArrowUpRight />
              </a>
            )}
            {i.mime === "application/pdf" && (
              <a href={asset(i.id)} download className="outline">
                <FileText />
                PDF
              </a>
            )}
            {own && !done && (
              <button
                className="outline"
                onClick={() =>
                  confirm("Close this " + i.kind + " for everyone?") &&
                  act("close", "Closed")
                }
              >
                {market
                  ? tr("Mark unavailable")
                  : room
                    ? tr("End room")
                    : tr("Close")}
              </button>
            )}
          </div>
          <div className="spread cardFooter">
            <button onClick={() => go("Profile", 0, own ? 0 : i.uid)}>
              <Avatar user={user} />
              {own ? tr("You") : user?.name || "Member"}
              {user?.verified && <BadgeCheck />}
            </button>
            <div className="row">
              <button
                title={tr("Save")}
                aria-label={tr("Save item")}
                aria-pressed={i.saved}
                onClick={() =>
                  act(
                    i.saved ? "unsave" : "save",
                    i.saved ? "Removed from saved" : "Saved to bookmarks",
                  )
                }
              >
                <Bookmark fill={i.saved ? "currentColor" : "none"} />
              </button>
              {own ? (
                <button
                  aria-label="Delete item"
                  onClick={() =>
                    confirm("Delete this and its activity?") &&
                    act("remove", "Deleted")
                  }
                >
                  <Trash2 />
                </button>
              ) : (
                <button
                  aria-label="Report item"
                  onClick={async () => {
                    if (await report("item", i.id)) ctx.reload();
                  }}
                >
                  <Flag />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
export function Stories({
  items,
  ctx,
  add,
  doIt,
}: {
  items: Item[];
  ctx: Props;
  add: () => void;
  doIt: Action;
}) {
  const [key, K] = useState(0),
    { me, people = [] } = ctx.data;
  const stories = items.filter(
    (i) =>
      i.kind === "story" && !i.closed && Date.parse(i.expires!) > Date.now(),
  );
  const n = stories.findIndex((i) => i.id === key),
    s = stories[n];
  const person = (id: number) => people.find((p) => p.id === id);
  const next = () => K(stories[n + 1]?.id || 0);
  useEffect(() => {
    if (!s) return;
    const t = setTimeout(
      () => K(0),
      Math.max(0, Date.parse(s.expires!) - Date.now()),
    );
    return () => clearTimeout(t);
  }, [s?.id]);
  return (
    <div className="storiesStrip">
      <button className="addStory" onClick={add}>
        <div>
          <Avatar user={me} />
          <b>+</b>
        </div>
        {tr("Your story")}{" "}
      </button>
      {stories.map((i) => (
        <button key={i.id} onClick={() => K(i.id)}>
          <div>
            {i.mime ? (
              <CampusImage alt="" src={asset(i.id)} />
            ) : (
              <Avatar user={person(i.uid)} />
            )}
          </div>
          {person(i.uid)?.name.split(" ")[0] || "Campus"}
        </button>
      ))}
      <button className="storyLink" onClick={() => ctx.go("Polls")}>
        <div>
          <Vote />
        </div>
        {tr("Polls")}{" "}
      </button>
      <button className="storyLink lilac" onClick={() => ctx.go("Live Rooms")}>
        <div>
          <Radio />
        </div>
        {tr("Live rooms")}{" "}
      </button>
      {s && (
        <Sheet
          title={(person(s.uid)?.name || "Campus") + " · " + age(s.created)}
          close={() => K(0)}
        >
          <div className="storySteps">
            {stories.map((t, j) => (
              <i className={j <= n ? "lit" : ""} key={t.id} />
            ))}
          </div>
          <div className="storyScene">
            {s.mime && <CampusImage src={asset(s.id)} alt="Story" />}
            <h3>{s.title}</h3>
            <button
              className="prev"
              aria-label="Previous story"
              onClick={() => K(stories[n - 1]?.id || s.id)}
            >
              <ChevronLeft />
            </button>
            <button className="next" aria-label="Next story" onClick={next}>
              <ChevronRight />
            </button>
          </div>
          <div className="spread">
            <small>Expires {new Date(s.expires!).toLocaleString()}</small>
            {s.uid === me.id ? (
              <button
                onClick={() =>
                  confirm("Delete story?") &&
                  doIt("remove", { item: s.id }, "Deleted", () => K(0))
                }
              >
                <Trash2 />
                Delete
              </button>
            ) : (
              <button
                onClick={async () => {
                  if (await report("item", s.id)) {
                    K(0);
                    ctx.reload();
                  }
                }}
              >
                <Flag />
                {tr("Report")}{" "}
              </button>
            )}
          </div>
        </Sheet>
      )}
    </div>
  );
}
