import type express from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { file, photo } from "./media";
import { hub, blocked, canSee, systemReport } from "./hub";
import { mail, cookieName as session, ping } from "./security";
import { q, db, isDemo, campus, campuses } from "../../packages/database";
import { community } from "./community";
import { eventsRouter } from "./events";
const id = z.number().int().positive().max(2147483647),
  str = (n: number) => z.string().trim().max(n);
const fields =
  "id,name,bio,college,course,goal,skills,avatar,interests,verified,alumni";
const available = "not paused and archived_at is null";
const visiblePost =
  "(p.gid is null or exists(select 1 from groups g where g.id=p.gid and not g.paused and g.archived_at is null))";
export function mountCampus(app: express.Router) {
  app.get("/api/state", async (req, res) => {
    const u = res.locals.uid;
    const colleges = campuses.map(({ name, domains }) => ({ name, domains }));
    if (!u) {
      const groups = await q(
        "select id,name,topic,photo,false joined,0 members from groups where not paused and archived_at is null and photo<>24 order by id limit 6",
      );
      return res.json({ groups, demo: isDemo, mail, colleges });
    }
    const skip: ReadonlySet<string> | undefined = res.locals.skip;
    const groups = skip?.has("groups")
      ? undefined
      : await q(
          "select id,name,topic,photo,coalesce(g.owner_id=$1,false) as mine,exists(select from memberships where gid=g.id and uid=$1) joined,(select count(*)::int from memberships where gid=g.id) members from groups g where not g.paused and g.archived_at is null order by id",
          u || 0,
        );
    const people = skip?.has("people")
      ? undefined
      : await q(
          `select ${fields},exists(select from follows where uid=$1 and target=a.id) following,(select count(*)::int from follows where target=a.id) followers from users a where not a.suspended and ${canSee("a.id")} order by id desc`,
          u,
        );
    // Do not return author IDs on confessions or on any of their replies.
    const posts = skip?.has("posts")
      ? undefined
      : await q(
          `select p.id,p.gid,p.photo,p.body,p.created,p.kind,p.uid=$1 as mine,
 case when p.kind<>'confession' then p.uid end as uid,
 (select count(*)::int from actions where pid=p.id and kind='like') likes,
 array(select kind from actions where pid=p.id and uid=$1) flags,
 (select json_agg(json_build_object('uid',case when p.kind<>'confession' then c.uid end,'author',c.uid=p.uid,'body',c.body) order by c.id) from comments c where c.pid=p.id and (p.kind='confession' or ${canSee("c.uid")})) replies
 from posts p where ${visiblePost} and (p.kind='confession' or ${canSee("p.uid")}) and (p.id in(select p.id from posts p where ${visiblePost} order by p.id desc limit 100) or p.id in(select pid from actions where uid=$1 and kind='save')) order by p.id desc`,
          u,
        );
    const messages = skip?.has("messages")
      ? undefined
      : await q(
          `select * from messages where (sender=$1 or recipient=$1) and ${canSee("case when sender=$1 then recipient else sender end")} order by id desc limit 250`,
          u,
        );
    const alerts = skip?.has("alerts")
      ? undefined
      : await q(
          `select id,actor,pid,body,created,seen,destination from alerts where uid=$1 and (pid is null or exists(select 1 from posts p where p.id=alerts.pid and ${visiblePost})) and ${canSee("actor")} order by id desc limit 50`,
          u,
        );
    res.json({
      demo: isDemo,
      collegeId: campus().id,
      guest: res.locals.guest,
      admin: res.locals.admin,
      me: people?.find((a) => a.id === u),
      groups,
      people,
      posts,
      messages,
      alerts,
    });
  });
  app.use("/api", (_req, res, next) => {
    if (!res.locals.uid) return res.sendStatus(401);
    next();
  });
  app.post("/api/community", community);
  app.get("/api/manage/communities", async (_, res) => {
    if (!res.locals.admin) return res.sendStatus(403);
    res.json(
      await q(`select g.id,g.name,g.topic,g.paused,g.archived_at,g.owner_id,u.name as owner,
    (select count(*)::int from memberships where gid=g.id) members,
    (select count(*)::int from posts where gid=g.id) posts
    from groups g left join users u on u.id=g.owner_id order by g.id desc`),
    );
  });
  app.use("/api/hub", hub);
  app.use("/api/events", eventsRouter);
  app.get("/api/media/:kind/:ref", async (req, res) => {
    if (
      !["avatar", "post"].includes(req.params.kind) ||
      !id.safeParse(Number(req.params.ref)).success
    )
      return res.sendStatus(404);
    const [f] = await q<{ content: Uint8Array }>(
      `select content from media m where kind=$1 and ref=$2 and (m.kind<>'post' or exists(select 1 from posts p where p.id=m.ref and ${visiblePost})) and not exists(select from cc_blocks b where (b.uid=$3 and b.target=m.uid) or (b.uid=m.uid and b.target=$3))`,
      req.params.kind,
      Number(req.params.ref),
      res.locals.uid,
    );
    if (!f) return res.sendStatus(404);
    res.type("image/webp").send(Buffer.from(f.content));
  });
  app.get("/api/export", async (req, res) => {
    const u = res.locals.uid;
    if (res.locals.guest) return res.sendStatus(403);
    const result: Record<string, unknown> = {
      profile: (
        await q("select " + fields + ",email from users where id=$1", u)
      )[0],
    };
    for (const t of [
      "posts",
      "comments",
      "actions",
      "follows",
      "memberships",
      "cc_bookings",
      "cc_visits",
      "cc_chat",
      "cc_members",
      "cc_votes",
      "cc_saves",
      "cc_blocks",
      "cc_reports",
    ])
      result[t] = await q("select * from " + t + " where uid=$1", u);
    result.cc_items = await q(
      "select (to_jsonb(i)-'asset') as details,encode(asset,'base64') as file from cc_items i where uid=$1",
      u,
    );
    result.messages = await q("select * from messages where sender=$1", u);
    result.events = await q("select * from cc_events where organizer=$1", u);
    result.media = await q(
      "select kind,ref,encode(content,'base64') as webp from media where uid=$1",
      u,
    );
    res.attachment("quadmingle.json").json(result);
  });
  const unsafe = (s: string) =>
    /@|https?:\/\/|www\.|(?:\d[\s.()-]*){9,}/iu.test(
      s.normalize("NFKC").replace(/[\u200B-\u200D\uFEFF]/g, ""),
    );
  const warning =
    "Please remove handles, links, email addresses and phone numbers from anonymous discussions.";
  app.post(
    ["/api/post", "/api/comment", "/api/message"],
    rateLimit({
      windowMs: 60000,
      limit: 30,
      keyGenerator: (_, res) => String(res.locals.uid),
    }),
  );
  app.post("/api/:op", async (req, res) => {
    const { uid: u, token } = res.locals,
      b = req.body;
    switch (req.params.op) {
      case "logout":
        z.object({ all: z.boolean().optional() }).strict().parse(b);
        await q(
          b.all === true
            ? "delete from sessions where uid=$1"
            : "delete from sessions where token=$1",
          b.all === true ? u : token,
        );
        res.clearCookie(session);
        break;
      case "erase":
        z.object({}).strict().parse(b);
        if (res.locals.guest) return res.sendStatus(403);
        await q("delete from users where id=$1", u);
        res.clearCookie(session);
        break;
      case "profile": {
        const a = z
          .object({
            name: str(60).min(1),
            college: z.literal(campus().name).optional(),
            bio: str(300),
            course: str(120),
            skills: str(120),
            goal: str(120),
            interests: z.array(str(40).min(1)).max(30),
            photo: file.optional(),
          })
          .strict()
          .parse(b);
        const avatar = a.photo ? await photo(a.photo, 400) : null;
        await db.transaction(async (tx) => {
          if (avatar)
            await tx.query(
              "insert into media values ('avatar',$1,$1,$2) on conflict(kind,ref) do update set content=$2",
              [u, avatar],
            );
          await tx.query(
            "update users set name=$2,college=$3,bio=$4,course=$5,skills=$6,goal=$7,interests=$8,avatar=avatar or $9 where id=$1",
            [
              u,
              a.name,
              campus().name,
              a.bio,
              a.course,
              a.skills,
              a.goal,
              [...new Set(a.interests)],
              !!avatar,
            ],
          );
        });
        break;
      }
      case "group": {
        const group = z
          .object({ name: str(60).min(1), topic: str(40).min(1) })
          .strict()
          .parse(b);
        await q(
          "with g as (insert into groups(name,topic,photo,owner_id) values($2,$3,24,$1) returning id) insert into memberships select $1,id from g",
          u,
          group.name,
          group.topic,
        );
        break;
      }
      case "join":
      case "follow": {
        const { id: t, remove } = z
          .object({ id, remove: z.boolean().optional() })
          .strict()
          .parse(b);
        const follow = req.params.op === "follow";
        if (
          !follow &&
          !(await q("select id from groups where id=$1 and " + available, t))
            .length
        )
          return res.status(404).send("Community unavailable.");
        if (follow && (await blocked(u, t))) return res.sendStatus(403);
        if (follow && u === t) return res.sendStatus(400);
        const [table, col] = follow
          ? ["follows", "target"]
          : ["memberships", "gid"];
        if (remove)
          await q(`delete from ${table} where uid=$1 and ${col}=$2`, u, t);
        else if (follow)
          await q(
            "with f as (insert into follows values($1,$2) on conflict do nothing returning *) insert into alerts(uid,actor,body) select target,uid,'started following you' from f",
            u,
            t,
          );
        else
          await q(
            "insert into memberships values($1,$2) on conflict do nothing",
            u,
            t,
          );
        break;
      }
      case "post": {
        const {
          kind,
          body,
          gid,
          photo: upload,
        } = z
          .object({
            kind: z
              .enum(["message", "opinion", "confession"])
              .default("message"),
            body: str(2000).default(""),
            gid: z.number().int().nonnegative().max(2147483647).nullish(),
            photo: file.optional(),
          })
          .strict()
          .parse(b);
        if (!body && !(kind === "message" && upload))
          return res.status(400).send("Write something before posting.");
        if (kind === "confession") {
          if (upload || gid)
            return res
              .status(400)
              .send("Confessions are campus-wide and text only.");
          if (unsafe(body)) return res.status(400).send(warning);
        }
        if (
          gid &&
          !(
            await q(
              "select 1 from memberships m join groups g on g.id=m.gid where m.uid=$1 and m.gid=$2 and not g.paused and g.archived_at is null",
              u,
              gid,
            )
          ).length
        )
          return res.status(403).send("Join this community to post.");
        if (upload)
          await q(
            "with post as (insert into posts(uid,gid,body,kind,photo) values($1,$2,$3,$4,true) returning id) insert into media select 'post',id,$1,$5 from post",
            u,
            gid || null,
            body,
            kind,
            await photo(upload, 1280),
          );
        else
          await q(
            "insert into posts(uid,gid,body,kind) values($1,$2,$3,$4)",
            u,
            gid || null,
            body,
            kind,
          );
        break;
      }
      case "comment": {
        const { id: pid, body } = z
          .object({ id, body: str(500).min(1) })
          .strict()
          .parse(b);
        const [p] = await q(
          `select kind from posts p where id=$1 and ${visiblePost}`,
          pid,
        );
        if (!p) return res.status(404).send("Post no longer available.");
        if (p.kind === "confession" && unsafe(body))
          return res.status(400).send(warning);
        await q(
          `with c as (insert into comments(uid,pid,body) values($1,$2,$3) returning *)
 insert into alerts(uid,actor,pid,body) select p.uid,case when p.kind<>'confession' then c.uid end,p.id,'replied to your post' from c join posts p on c.pid=p.id where p.uid<>c.uid`,
          u,
          pid,
          body,
        );
        break;
      }
      case "action": {
        const {
          id: pid,
          kind,
          remove,
        } = z
          .object({
            id,
            kind: z.enum(["like", "save", "report"]),
            remove: z.boolean().optional(),
          })
          .strict()
          .parse(b);
        if (
          !(
            await q(`select 1 from posts p where id=$1 and ${visiblePost}`, pid)
          ).length
        )
          return res.status(404).send("Post unavailable.");
        if (remove)
          await q(
            "delete from actions where uid=$1 and pid=$2 and kind=$3",
            u,
            pid,
            kind,
          );
        else
          await q(
            `with a as (insert into actions values($1,$2,$3) on conflict do nothing returning *)
 insert into alerts(uid,actor,pid,body) select p.uid,case when p.kind<>'confession' then a.uid end,p.id,'liked your post' from a join posts p on p.id=a.pid where a.kind='like' and p.uid<>a.uid`,
            u,
            pid,
            kind,
          );
        if (kind === "report") {
          if (remove)
            await q(
              "delete from cc_reports where uid=$1 and kind='post' and ref=$2 and not resolved",
              u,
              pid,
            );
          else await systemReport(u, "post", pid, "Reported from feed");
        }
        break;
      }
      case "delete": {
        const removed = await q(
          "with gone as (delete from posts where id=$2 and uid=$1 returning id) , cleaned as (delete from media where kind='post' and ref in(select id from gone)) select id from gone",
          u,
          z.object({ id }).strict().parse(b).id,
        );
        if (!removed.length) return res.status(404).send("Post unavailable.");
        break;
      }
      case "message": {
        const { id: recipient, body } = z
          .object({ id, body: str(1500).min(1) })
          .strict()
          .parse(b);
        if (await blocked(u, recipient)) return res.sendStatus(403);
        if (recipient === u) return res.sendStatus(400);
        await q(
          "insert into messages(sender,recipient,body) values($1,$2,$3)",
          u,
          recipient,
          body,
        );
        ping(recipient);
        break;
      }
      case "read":
        await q(
          "update messages set seen=true where recipient=$1 and sender=$2 and not seen",
          u,
          z.object({ id }).strict().parse(b).id,
        );
        break;
      case "seen":
        z.object({}).strict().parse(b);
        await q("update alerts set seen=true where uid=$1 and not seen", u);
        break;
      default:
        return res.sendStatus(404);
    }
    res.json(true);
  });
}
