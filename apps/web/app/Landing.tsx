"use client";
import { tr, LanguagePicker } from "./languages";
import { useRef, useState } from "react";
import {
  ShoppingBag,
  BookOpen,
  Camera,
  Music2,
  CodeXml,
  Trophy,
  Palette,
  Mountain,
  Users,
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Compass,
  Heart,
  Send,
  Zap,
  Menu,
  X,
  CalendarDays,
  Ghost,
  MessagesSquare,
  Sun,
  Moon,
} from "lucide-react";
import { Group } from "./types";
export function Brand({ home }: { home: () => void }) {
  return (
    <button className="brand" aria-label="QuadMingle" onClick={home}>
      <img src="/logo.svg" alt="" />
      <span>
        Quad<b>Mingle</b>
      </span>
    </button>
  );
}
export function GroupCard({
  g,
  onClick,
  member = false,
}: {
  g: Group;
  onClick: () => void;
  member?: boolean;
}) {
  const Icon =
    (
      {
        15: Camera,
        17: Music2,
        21: CodeXml,
        18: Trophy,
        19: Palette,
        20: Mountain,
      } as Record<number, typeof Camera>
    )[g.photo] || Users;
  return (
    <button className="groupCard" onClick={onClick}>
      <img src={"/" + g.photo + ".jpg"} alt="" />
      <div>
        <small>
          <Icon />
          {g.photo === 24 ? g.topic : tr(g.topic)}
        </small>
        <h3>
          {g.name}
          <ArrowUpRight />
        </h3>
        {member && (
          <span>
            {g.joined ? "Joined · " : ""}
            {g.members} {g.members === 1 ? tr("member") : tr("members")}
          </span>
        )}
      </div>
    </button>
  );
}
function Collage({ open }: { open: (i: number) => void }) {
  const profiles = [
    ["Maya", 28, 0, Camera, "Photography"],
    ["Jordan", 33, 2, CodeXml, "Coding"],
    ["Anika", 9, 1, Music2, "Music"],
  ] as const;
  return (
    <div className="art">
      <svg viewBox="0 0 600 540" aria-hidden="true" className="paths">
        <g
          stroke="#8674ff"
          strokeWidth="2.5"
          strokeDasharray="7 8"
          fill="none"
          strokeLinecap="round"
        >
          <path d="M65 158 Q64 37 190 59 C337 98 260 159 219 112 S291 26 346 44" />
          <path d="M480 229 C661 238 594 433 512 432 M370 454 C220 556 11 459 68 376" />
        </g>
        <g fill="#ffbd42" stroke="#ffac23" strokeWidth="2">
          <path d="M103 24Q107 51 127 53Q107 57 103 83Q99 57 79 53Q99 49 103 24" />
          <path d="M60 66Q62 81 74 83Q62 86 60 101Q57 86 46 83Q57 81 60 66" />
        </g>
        <path
          d="M535 65l15 -27m1 44 27 -11m-22 31 21 4M201 445l-14 25m-1-37-29 13"
          stroke="#8364ff"
          strokeWidth="6"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
      {profiles.map(([name, photo, i, Icon, topic], j) => (
        <button
          key={name}
          className={"print p" + j}
          onClick={() => open(i)}
          aria-label={"Explore " + topic + " with " + name + " (demo)"}
        >
          <img src={"/" + photo + ".jpg"} alt="" />
          <strong>
            <Icon />
            {tr(topic)}
          </strong>
        </button>
      ))}
      <span className="love">
        <Heart fill="white" stroke="white" />
      </span>
      <Send
        className="plane"
        fill="#8271ff"
        color="#5945ee"
        strokeWidth={1.4}
      />
      <span className="spark">✦</span>
    </div>
  );
}
export default function Landing({
  groups,
  campus,
  demo,
  enter,
  modal,
  show,
  busy,
  theme,
  dark,
}: {
  groups: Group[];
  campus?: string;
  demo: boolean;
  enter: (s: string) => void;
  modal: (s: string) => void;
  show: (g: Group) => void;
  busy: boolean;
  theme: () => void;
  dark: boolean;
}) {
  const [menu, toggle] = useState(false),
    rail = useRef<HTMLDivElement>(null);
  const home = () => {
    window.scrollTo(0, 0);
    toggle(false);
  };
  const join = () => modal("Join QuadMingle");
  return (
    <>
      <header>
        <div className="wrap spread">
          <Brand home={home} />
          <nav className={menu ? "open" : ""}>
            <button
              className="accent"
              onClick={() => enter("Campus Buzz")}
              disabled={busy}
            >
              <Zap />
              {tr("Campus Buzz")}{" "}
            </button>
            {["Communities", "Features", "How it works", "FAQ"].map((n) => (
              <a
                key={n}
                href={"#" + n.split(" ")[0]}
                onClick={() => toggle(false)}
              >
                {tr(n)}
              </a>
            ))}
          </nav>
          <div className="tools">
            <LanguagePicker />
            <button onClick={() => modal("Log in")}>{tr("Log in")}</button>
            <button
              className="primary"
              disabled={busy}
              onClick={() => (demo ? enter("Campus Buzz") : join())}
            >
              {demo ? tr("Try demo") : tr("Get started")}
              <ArrowRight />
            </button>
            <button
              className="mobile"
              aria-label="Menu"
              onClick={() => toggle(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="wrap heroGrid">
            <div className="copy">
              <div className="eyebrow">
                <span />
                {campus && !demo ? campus : tr("The college social network")}
              </div>
              <h1>
                {tr("Your Campus.")} <br />
                <em>
                  {tr("Your Circle.")}{" "}
                  <svg viewBox="0 0 470 22" preserveAspectRatio="none">
                    <path d="M4 18Q195 -6 463 12Q240 7 4 22" fill="#998aff" />
                  </svg>
                </em>
              </h1>
              <p>
                {tr(
                  "Discover people who share your interests, build communities, showcase your talents and unlock opportunities beyond the classroom.",
                )}{" "}
              </p>
              <div className="row ctas">
                <button className="primary" onClick={join}>
                  {tr("Join QuadMingle")} <ArrowRight />
                </button>
                <a className="outline" href="#Communities">
                  <Compass />
                  {tr("Explore Communities")}{" "}
                </a>
              </div>
            </div>
            <Collage open={(i) => (groups[i] ? show(groups[i]) : join())} />
          </div>
        </section>
        <section className="wrap block" id="Communities">
          <div className="spread">
            <h2>{tr("Explore communities")}</h2>
            <div className="row">
              {[-1, 1].map((n) => (
                <button
                  key={n}
                  className="circle"
                  aria-label={(n === 1 ? "Next" : "Previous") + " communities"}
                  onClick={() =>
                    rail.current?.scrollBy({
                      left: n * 310,
                      behavior: "smooth",
                    })
                  }
                >
                  {n === 1 ? <ArrowRight /> : <ArrowLeft />}
                </button>
              ))}
            </div>
          </div>
          <p className="note">
            {tr("Find your circle by interest · Starter communities")}{" "}
          </p>
          <div className="rail" ref={rail}>
            {groups.slice(0, 6).map((g) => (
              <GroupCard g={g} key={g.id} onClick={() => show(g)} />
            ))}
          </div>
        </section>
        <section id="Features" className="band">
          <div className="wrap block">
            <h2>{tr("Beyond the classroom")}</h2>
            <div className="grid">
              {(
                [
                  [
                    Ghost,
                    "Campus Buzz",
                    "Post photos, share opinions or write a confession without showing your name to other members.",
                  ],
                  [
                    CalendarDays,
                    "Events",
                    "Find a meetup, reserve your spot and keep your plans in one place.",
                  ],
                  [
                    MessagesSquare,
                    "Messages",
                    "Meet people who share your interests and start a conversation.",
                  ],
                  [
                    Users,
                    "Find My Squad",
                    "Build a team for a hackathon, study session or weekend adventure.",
                  ],
                  [
                    ShoppingBag,
                    "Marketplace",
                    "Buy, rent or swap with people on your campus.",
                  ],
                  [
                    BookOpen,
                    "Study Hub",
                    "Explore shared notes, past papers and study guides.",
                  ],
                ] as const
              ).map(([Icon, title, body]) => (
                <article key={title}>
                  <Icon className="accent" />
                  <h3>{tr(title)}</h3>
                  <p>{tr(body)}</p>
                  <button
                    className="accent"
                    disabled={busy}
                    onClick={() => enter(title)}
                  >
                    {tr("Explore")} {tr(title)}
                    <ArrowRight />
                  </button>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section id="How" className="wrap block">
          <h2>{tr("How it works")}</h2>
          <div className="grid">
            {[
              "Create your profile",
              "Choose your interests",
              "Join a community",
            ].map((s, i) => (
              <h3 key={s}>
                <span className="accent">0{i + 1}</span>　{tr(s)}
              </h3>
            ))}
          </div>
          <h2 id="FAQ">{tr("Frequently asked questions")}</h2>
          {[
            ["Is it free?", "Yes. The campus pilot is free to join."],
            [
              "Who sees my posts?",
              "All signed-in members can see your posts, including community posts. Direct messages are only shown to participants.",
            ],
            [
              "Are confessions anonymous?",
              "Other members see no profile on confessions or replies in those threads. The server keeps account links for moderation. Avoid identifying details.",
            ],
            [
              "Can I host a meetup?",
              "Open Events, choose New event and fill in the time, location and number of seats. When the event fills up, new guests can join a waitlist.",
            ],
          ].map(([a, b]) => (
            <details key={a}>
              <summary>{tr(a)}</summary>
              <p>{tr(b)}</p>
            </details>
          ))}
          <button className="primary" onClick={join}>
            {tr("Join QuadMingle")} <ArrowRight />
          </button>
        </section>
      </main>
      <footer className="wrap spread">
        <div className="company">
          <Brand home={home} />
          <small>quadmingle.in</small>
        </div>
        <a href="/terms.html">{tr("Terms")}</a>
        <a href="/privacy.html">{tr("Privacy")}</a>
        <button onClick={theme} aria-label={tr("Change theme")}>
          {dark ? <Sun /> : <Moon />}
        </button>
      </footer>
    </>
  );
}
