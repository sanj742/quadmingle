import { Router } from "express";
import { z } from "zod";
import { db, q } from "../../packages/database";
export const admin = Router();
admin.use((req, res, next) => {
  if (!res.locals.admin && !(res.locals.guest && req.method === "GET"))
    return res.sendStatus(403);
  next();
});
admin.get("/", async (_, res) => {
  const [stats] = await q(
    `select (select count(*)::int from users) total,(select count(*)::int from users where verified) verified,(select count(*)::int from cc_visits where day=current_date) today,(select count(distinct uid)::int from cc_visits where day>current_date-7) weekly,(select count(*)::int from users where joined_at<now()-interval '7 days' and id in (select uid from cc_visits where day>current_date-7)) returning_users,(select count(*)::int from users where joined_at<now()-interval '7 days') eligible,(select count(*)::int from posts) posts,(select count(*)::int from cc_bookings) bookings`,
  );
  if (!res.locals.admin)
    return res.json({
      stats,
      reports: [],
      suspended: [],
      audit: [],
      preview: true,
    });
  const reports = await q(`select r.id,r.kind,r.ref,r.reason,r.created,
 coalesce(p.body,i.title||' · '||i.body,m.body,c.body,usr.name,'Already removed') content,
 coalesce(p.uid,i.uid,m.sender,c.uid,usr.id) owner,
 case when p.photo then '/api/media/post/'||p.id::text when i.mime='image/webp' then '/api/hub/asset/'||i.id::text end as image
 from cc_reports r left join posts p on r.kind='post' and p.id=r.ref
 left join users usr on r.kind='user' and usr.id=r.ref
 left join cc_items i on r.kind='item' and i.id=r.ref
 left join messages m on r.kind='message' and m.id=r.ref
 left join cc_chat c on r.kind='chat' and c.id=r.ref where not r.resolved order by r.id`);
  const suspended = await q("select id,name from users where suspended");
  const audit = await q("select * from cc_audit order by id desc limit 20");
  res.json({ stats, reports, suspended, audit, preview: false });
});
admin.post("/", async (req, res) => {
  const { id, decision } = z
    .object({
      id: z.number().int().positive(),
      decision: z.enum(["dismiss", "remove", "suspend", "restore"]),
    })
    .strict()
    .parse(req.body);
  const mod = res.locals.uid;
  const table = {
    post: ["posts", "uid"],
    item: ["cc_items", "uid"],
    chat: ["cc_chat", "uid"],
    message: ["messages", "sender"],
    user: ["users", "id"],
  } as const;
  const ok = await db.transaction(async (tx) => {
    if (decision === "restore") {
      await tx.query(
        "update users set suspended=false,suspended_until=null where id=$1",
        [id],
      );
      await tx.query(
        "insert into cc_audit(moderator,kind,ref,decision) values($1,'user',$2,$3)",
        [mod, id, decision],
      );
      return true;
    }
    const {
      rows: [r],
    } = await tx.query<{ kind: keyof typeof table; ref: number }>(
      "select kind,ref from cc_reports where id=$1 and not resolved for update",
      [id],
    );
    if (!r || !table[r.kind]) return false;
    const [name, col] = table[r.kind];
    if (decision === "remove") {
      if (r.kind === "user") return false;
      await tx.query("delete from " + name + " where id=$1", [r.ref]);
      if (r.kind === "post")
        await tx.query("delete from media where kind='post' and ref=$1", [
          r.ref,
        ]);
    }
    if (decision === "suspend") {
      const {
        rows: [person],
      } = await tx.query<{ uid: number }>(
        "select " + col + " as uid from " + name + " where id=$1",
        [r.ref],
      );
      if (!person || person.uid === mod) return false;
      await tx.query(
        "update users set suspended=true,suspended_until=null where id=$1",
        [person.uid],
      );
      await tx.query("delete from sessions where uid=$1", [person.uid]);
    }
    await tx.query(
      "update cc_reports set resolved=true where kind=$1 and ref=$2",
      [r.kind, r.ref],
    );
    await tx.query(
      "insert into cc_audit(moderator,kind,ref,decision) values($1,$2,$3,$4)",
      [mod, r.kind, r.ref, decision],
    );
    return true;
  });
  if (!ok) return res.status(409).send("This action is unavailable.");
  res.json(true);
});
