"use client";
import { useEffect, useState, useRef, type FormEvent } from "react";
import {
  UserPlus,
  Search,
  ChevronRight,
  Plus,
  ShieldCheck,
  UsersRound,
  UserRound,
  Settings2,
  X,
  Check,
  Trash2,
} from "lucide-react";
import { Sheet } from "./HubForms";
import { api } from "./hubTypes";
import type { Member } from "./types";
import { tr } from "./languages";

type Update = () => void;
type Person = { owner?: boolean; id: number; name: string; suspended: boolean };
type Student = Person & {
  email: string;
  protected: boolean;
  total: number;
  suspended_until?: string;
  joined_at: string;
};
type Team = {
  id: number;
  name: string;
  topic: string;
  owner_id?: number;
  owner?: string;
  members: number;
  posts?: number;
  paused?: boolean;
  archived_at?: string;
};
type StudentOp = "add" | "warn" | "suspend" | "restore" | "logout" | "delete";
const accountLabels = {
  add: "Add student",
  warn: "Send warning",
  suspend: "Suspend account",
  restore: "Restore account",
  logout: "Sign out everywhere",
  delete: "Delete account",
};
function Finder({
  value,
  change,
  label,
}: {
  value: string;
  change: (v: string) => void;
  label: string;
}) {
  return (
    <label className="search">
      <Search />
      <input
        type="search"
        aria-label={tr(label)}
        placeholder={tr(label)}
        value={value}
        maxLength={254}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
function Failure({ error }: { error: string }) {
  return error ? (
    <p role="alert" className="manageError">
      {tr(error)}
    </p>
  ) : null;
}
function date(s: string) {
  return new Date(s).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
export function Accounts({ updated }: { updated: Update }) {
  const [query, Q] = useState(""),
    [page, P] = useState(0),
    [list, L] = useState<Student[]>([]),
    [mail, Mail] = useState(false),
    [rev, R] = useState(0),
    [wait, W] = useState(true),
    [busy, B] = useState(false),
    [err, E] = useState(""),
    [action, A] = useState<StudentOp>(),
    [target, T] = useState<Student>(),
    [key, K] = useState("");
  const lock = useRef(false);
  useEffect(() => {
    let current = true;
    W(true);
    const timer = setTimeout(() => {
      api<{ students: Student[]; mail: boolean }>(
        "manage/accounts?term=" +
          encodeURIComponent(query.trim()) +
          "&page=" +
          page,
      )
        .then((d) => {
          if (current) {
            L(d.students);
            Mail(d.mail);
            if (!d.students.length && page) P(page - 1);
          }
        })
        .catch((e) => {
          if (current) E(e.message);
        })
        .finally(() => {
          if (current) W(false);
        });
    }, 180);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, page, rev]);
  function open(a: StudentOp, u?: Student) {
    T(u);
    A(a);
    E("");
    K("");
  }
  function close() {
    if (!lock.current) {
      K("");
      A(undefined);
      E("");
      T(undefined);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current || !action) return;
    lock.current = true;
    B(true);
    E("");
    try {
      const fields = Object.fromEntries(new FormData(e.currentTarget));
      const d = await api<{ temporary?: string }>("manage/accounts", {
        op: action,
        id: target?.id,
        ...fields,
        ...(action === "suspend" ? { days: Number(fields.days) } : {}),
      });
      if (d.temporary) K(d.temporary);
      else A(undefined);
      R((i) => i + 1);
      updated();
    } catch (e) {
      E((e as Error).message);
    } finally {
      lock.current = false;
      B(false);
    }
  }
  return (
    <div className="manage">
      <div className="manageHead">
        <Finder
          value={query}
          change={(v) => {
            Q(v);
            P(0);
            E("");
          }}
          label="Name, email or ID"
        />
        {!mail && (
          <button className="primary" onClick={() => open("add")}>
            <UserPlus />
            {tr("Add student")}
          </button>
        )}
      </div>
      {mail && (
        <small>
          {tr("New students join with their verified college email.")}
        </small>
      )}
      {!action && <Failure error={err} />}
      {wait ? (
        <p>{tr("Loading…")}</p>
      ) : list.length === 0 ? (
        <p>{tr("No students found")}</p>
      ) : (
        list.map((u) => (
          <article className="manageRow" key={u.id}>
            <div className="manageIdentity">
              <i>{u.protected ? <ShieldCheck /> : <UserRound />}</i>
              <div>
                <b>
                  {u.name} · #{u.id}
                </b>
                <small>{u.email}</small>
                <small>
                  {tr("Joined")} {date(u.joined_at)}
                </small>
              </div>
              <span className={u.suspended ? "badge pause" : "badge"}>
                {tr(
                  u.protected ? "Admin" : u.suspended ? "Suspended" : "Active",
                )}
                {u.suspended_until && " · " + date(u.suspended_until)}
              </span>
            </div>
            {!u.protected && (
              <div className="manageActs">
                {(u.suspended
                  ? (["restore", "delete"] as const)
                  : (["warn", "suspend", "logout", "delete"] as const)
                ).map((a) => (
                  <button
                    key={a}
                    className={a === "delete" ? "remove" : ""}
                    onClick={() => open(a, u)}
                  >
                    {tr(accountLabels[a])}
                  </button>
                ))}
              </div>
            )}
          </article>
        ))
      )}
      {(page > 0 || Number(list[0]?.total) > 20) && (
        <div className="spread">
          <button disabled={!page} onClick={() => P(page - 1)}>
            {tr("Previous")}
          </button>
          <small>
            {page + 1} / {Math.max(1, Math.ceil((list[0]?.total || 0) / 20))}
          </small>
          <button
            disabled={20 * (page + 1) >= (list[0]?.total || 0)}
            onClick={() => P(page + 1)}
          >
            {tr("Next")}
          </button>
        </div>
      )}
      {action && (
        <Sheet close={close} title={tr(accountLabels[action])}>
          {key ? (
            <div className="managerBody">
              <p>
                {tr(
                  "Share this temporary password privately. The student must change it at first login.",
                )}
              </p>
              <code className="tempKey">{key}</code>
              <button className="primary" onClick={close}>
                {tr("Done")}
              </button>
            </div>
          ) : (
            <form className="managerBody" onSubmit={submit}>
              {target && (
                <p>
                  <strong>{target.name}</strong>
                  <br />
                  {target.email} · #{target.id}
                </p>
              )}
              {action === "add" && (
                <>
                  <label>
                    {tr("Full name")}
                    <input name="name" required maxLength={60} />
                  </label>
                  <label>
                    {tr("Email")}
                    <input name="email" type="email" required maxLength={254} />
                  </label>
                </>
              )}
              {action === "suspend" && (
                <label>
                  {tr("Duration")}
                  <select name="days">
                    {[
                      [1, "24 hours"],
                      [7, "7 days"],
                      [30, "30 days"],
                      [0, "Until restored"],
                    ].map(([v, t]) => (
                      <option key={v} value={v}>
                        {tr(String(t))}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {(action === "suspend" || action === "warn") && (
                <label>
                  {tr(
                    action === "warn"
                      ? "Warning to student"
                      : "Reason for suspension",
                  )}
                  <textarea name="reason" required maxLength={250} />
                </label>
              )}
              {action === "delete" && (
                <>
                  <p>
                    {tr(
                      "Permanently delete this account, posts, messages and uploads. This cannot be undone.",
                    )}
                  </p>
                  <label>
                    {tr("Type the account email to confirm")}
                    <input
                      type="email"
                      autoComplete="off"
                      required
                      name="confirm"
                    />
                  </label>
                </>
              )}
              <Failure error={err} />
              <button
                disabled={busy}
                className={
                  action === "delete" ? "primary removeSolid" : "primary"
                }
              >
                {tr(accountLabels[action])}
              </button>
            </form>
          )}
        </Sheet>
      )}
    </div>
  );
}

export function CommunityList({
  people,
  updated,
}: {
  people: Member[];
  updated: Update;
}) {
  const [items, L] = useState<Team[]>([]),
    [query, Q] = useState(""),
    [rev, R] = useState(0),
    [selected, S] = useState<Team | "new">(),
    [err, E] = useState(""),
    [loaded, F] = useState(false);
  useEffect(() => {
    let live = true;
    api<Team[]>("manage/communities")
      .then((items) => {
        if (live) {
          L(items);
          F(true);
        }
      })
      .catch((e) => {
        if (live) E(e.message);
      });
    return () => {
      live = false;
    };
  }, [rev]);
  const matches = items.filter((g) =>
    (g.name + " " + g.topic).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="manage">
      <div className="manageHead">
        <Finder value={query} change={Q} label="Search communities" />
        <button className="primary" onClick={() => S("new")}>
          <Plus />
          {tr("New community")}
        </button>
      </div>
      <Failure error={err} />
      {loaded && !matches.length && <p>{tr("No matching communities")}</p>}
      {matches.map((g) => (
        <button
          key={g.id}
          className="manageRow manageIdentity"
          onClick={() => S(g)}
        >
          <i>
            <UsersRound />
          </i>
          <div>
            <b>{g.name}</b>
            <small>
              {g.members} {tr("members")} · {g.posts} {tr("Posts")} ·{" "}
              {g.owner || tr("Campus")}
            </small>
          </div>
          <span className={g.archived_at || g.paused ? "badge pause" : "badge"}>
            {tr(g.archived_at ? "Trash" : g.paused ? "Paused" : "Active")}
          </span>
          <ChevronRight />
        </button>
      ))}
      {selected && (
        <CommunityEditor
          team={selected}
          people={people}
          admin
          close={() => S(undefined)}
          updated={() => {
            R((i) => i + 1);
            updated();
          }}
        />
      )}
    </div>
  );
}

export function ManageButton({
  team,
  people,
  admin,
  updated,
}: {
  team: Team;
  people: Member[];
  admin: boolean;
  updated: Update;
}) {
  const [open, O] = useState(false);
  return (
    <>
      <button className="outline" onClick={() => O(true)}>
        <Settings2 />
        {tr("Manage community")}
      </button>
      {open && (
        <CommunityEditor
          team={team}
          people={people}
          admin={admin}
          close={() => O(false)}
          updated={updated}
        />
      )}
    </>
  );
}
function CommunityEditor({
  team,
  people,
  admin,
  close,
  updated,
}: {
  team: Team | "new";
  people: Member[];
  admin: boolean;
  close: () => void;
  updated: Update;
}) {
  const g = team === "new" ? undefined : team;
  const [members, L] = useState<Person[]>([]),
    [rev, R] = useState(0),
    [busy, B] = useState(false),
    [err, E] = useState(""),
    [search, Q] = useState(""),
    [deleting, D] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    if (!g) return;
    let live = true;
    api<Person[]>("community", { id: g.id, op: "members" })
      .then((d) => {
        if (live) L(d);
      })
      .catch((e) => {
        if (live) E(e.message);
      });
    return () => {
      live = false;
    };
  }, [g?.id, rev]);
  async function act(op: string, fields: object = {}, ask = "") {
    if (lock.current || (ask && !window.confirm(ask))) return;
    lock.current = true;
    B(true);
    E("");
    try {
      if (!g) await api("group", fields);
      else await api("community", { op, id: g.id, ...fields });
      updated();
      if (op === "remove" || op === "add") {
        R((i) => i + 1);
        Q("");
      } else close();
    } catch (e) {
      E((e as Error).message);
    } finally {
      lock.current = false;
      B(false);
    }
  }
  const results = (p: Person) =>
    [p.name, p.id]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase());
  const ids = new Set(members.map((m) => m.id));
  return (
    <Sheet
      close={() => {
        if (!busy) close();
      }}
      title={tr(g ? "Manage community" : "New community")}
    >
      <div className="managerBody">
        {g?.archived_at ? (
          <>
            <h3>{g.name}</h3>
            <p>
              {tr("Restore by")}{" "}
              {date(
                new Date(
                  new Date(g.archived_at).getTime() + 30 * 86400000,
                ).toISOString(),
              )}
            </p>
            <button
              className="primary"
              disabled={busy}
              onClick={() => act("restore")}
            >
              {tr("Restore community")}
            </button>
          </>
        ) : deleting && g ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void act("delete", {
                confirm: new FormData(e.currentTarget).get("confirm"),
              });
            }}
          >
            <p>
              {tr(
                "The community and its posts will disappear for everyone. Restore within 30 days before permanent deletion.",
              )}
            </p>
            <label>
              {tr("Type the community name to confirm")}{" "}
              <strong>{g.name}</strong>
              <input
                required
                name="confirm"
                autoComplete="off"
                maxLength={60}
              />
            </label>
            <button className="primary removeSolid" disabled={busy}>
              {tr("Delete community")}
            </button>
            <button
              type="button"
              onClick={() => {
                D(false);
                E("");
              }}
            >
              {tr("Cancel")}
            </button>
          </form>
        ) : (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void act(
                  "edit",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
              }}
            >
              <label>
                {tr("Community name")}
                <input
                  required
                  name="name"
                  defaultValue={g?.name}
                  maxLength={60}
                />
              </label>
              <label>
                {tr("Interest")}
                <input
                  required
                  name="topic"
                  defaultValue={g?.topic}
                  maxLength={40}
                />
              </label>
              <button className="primary" disabled={busy}>
                <Check />
                {tr(g ? "Save changes" : "Create community")}
              </button>
            </form>
            {g && (
              <>
                <h3>
                  {tr("Members")} · {members.length}
                </h3>
                <Finder
                  label={admin ? "Find or add a member" : "Search members"}
                  value={search}
                  change={Q}
                />
                <div className="manageMembers">
                  {members.filter(results).map((p) => (
                    <div className="manageLine" key={p.id}>
                      <span>
                        {p.name} · #{p.id}
                        {p.suspended && " · " + tr("Suspended")}
                      </span>
                      {p.owner || g.owner_id === p.id ? (
                        <small>{tr("Owner")}</small>
                      ) : (
                        <>
                          {admin && !p.suspended && (
                            <button
                              disabled={busy}
                              onClick={() =>
                                act(
                                  "transfer",
                                  { target: p.id },
                                  tr("Transfer ownership") +
                                    " → " +
                                    p.name +
                                    " #" +
                                    p.id +
                                    "?",
                                )
                              }
                            >
                              {tr("Make owner")}
                            </button>
                          )}
                          <button
                            className="remove"
                            disabled={busy}
                            aria-label={tr("Remove") + " " + p.name}
                            onClick={() =>
                              act(
                                "remove",
                                { target: p.id },
                                tr("Remove") + " " + p.name + " #" + p.id + "?",
                              )
                            }
                          >
                            <X />
                            {tr("Remove")}
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                  {admin &&
                    search.trim() &&
                    people
                      .filter(
                        (p) =>
                          !ids.has(p.id) && results({ ...p, suspended: false }),
                      )
                      .slice(0, 12)
                      .map((p) => (
                        <div className="manageLine" key={p.id}>
                          <span>
                            {p.name} · #{p.id}
                          </span>
                          <button
                            disabled={busy}
                            onClick={() => act("add", { target: p.id })}
                          >
                            <Plus />
                            {tr("Add")}
                          </button>
                        </div>
                      ))}
                </div>
                {admin && (
                  <div className="manageActs">
                    <button
                      disabled={busy}
                      onClick={() =>
                        act(
                          g.paused ? "resume" : "pause",
                          {},
                          tr(
                            g.paused ? "Resume community" : "Pause community",
                          ) +
                            " · " +
                            g.name +
                            "?",
                        )
                      }
                    >
                      {tr(g.paused ? "Resume community" : "Pause community")}
                    </button>
                    <button
                      className="remove"
                      disabled={busy}
                      onClick={() => {
                        D(true);
                        E("");
                      }}
                    >
                      <Trash2 />
                      {tr("Delete community")}
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
        <Failure error={err} />
      </div>
    </Sheet>
  );
}
