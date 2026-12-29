import type { RequestHandler } from "express";
import { z } from "zod";
import { db } from "../../packages/database";
const id = z.number().int().positive().max(2147483647);
const label = z.string().trim().min(1).max(60);
const action = z.discriminatedUnion("op", [
  z.object({ op: z.literal("members"), id }).strict(),
  z
    .object({
      op: z.literal("edit"),
      id,
      name: label,
      topic: z.string().trim().min(1).max(40),
    })
    .strict(),
  z.object({ op: z.literal("delete"), id, confirm: label }).strict(),
  z.object({ op: z.enum(["pause", "resume", "restore"]), id }).strict(),
  z
    .object({ op: z.enum(["add", "remove", "transfer"]), id, target: id })
    .strict(),
]);
export const community: RequestHandler = async (req, res) => {
  const { uid, admin } = res.locals;
  const a = action.parse(req.body);
  const result = await db.transaction(async (tx) => {
    const {
      rows: [g],
    } = await tx.query<{
      name: string;
      owner_id: number | null;
      paused: boolean;
      archived_at: Date | null;
      recoverable: boolean;
    }>(
      "select name,owner_id,paused,archived_at,archived_at>now()-interval '30 days' recoverable from groups where id=$1 for update",
      [a.id],
    );
    if (!g) return 404;
    if (
      !admin &&
      (uid !== g.owner_id ||
        g.paused ||
        g.archived_at ||
        !["members", "remove", "edit"].includes(a.op))
    )
      return 403;
    if (a.op === "members") {
      return (
        await tx.query(
          `select u.id,u.name,coalesce(g.owner_id=u.id,false) as owner,
            case when $2::boolean then u.suspended else false end as suspended
          from memberships m join users u on u.id=m.uid join groups g on g.id=m.gid
          where m.gid=$1 order by lower(u.name),u.id`,
          [a.id, !!admin],
        )
      ).rows;
    }
    if (g.archived_at && a.op !== "restore") return 409;
    if (a.op === "edit") {
      await tx.query("update groups set name=$2,topic=$3 where id=$1", [
        a.id,
        a.name,
        a.topic,
      ]);
    } else if (a.op === "delete") {
      if (a.confirm !== g.name) return 409;
      await tx.query("update groups set archived_at=now() where id=$1", [a.id]);
    } else if (a.op === "restore") {
      if (!g.recoverable) return 409;
      await tx.query("update groups set archived_at=null where id=$1", [a.id]);
    } else if (a.op === "pause" || a.op === "resume") {
      await tx.query("update groups set paused=$2 where id=$1", [
        a.id,
        a.op === "pause",
      ]);
    } else if ("target" in a) {
      if (a.op === "remove") {
        if (g.owner_id === a.target) return 409;
        if (
          !(
            await tx.query(
              "delete from memberships where gid=$1 and uid=$2 returning uid",
              [a.id, a.target],
            )
          ).rows.length
        )
          return 404;
      } else {
        if (
          !(
            await tx.query(
              "select id from users where id=$1 and not suspended",
              [a.target],
            )
          ).rows.length
        )
          return 404;
        await tx.query(
          "insert into memberships(uid,gid) values($1,$2) on conflict do nothing",
          [a.target, a.id],
        );
        if (a.op === "transfer")
          await tx.query("update groups set owner_id=$1 where id=$2", [
            a.target,
            a.id,
          ]);
      }
    }
    await tx.query(
      "insert into cc_audit(moderator,kind,ref,decision) values ($1,'community',$2,$3)",
      [uid, a.id, a.op + ("target" in a ? " #" + a.target : "")],
    );
    return true;
  });
  if (typeof result === "number")
    return res
      .status(result)
      .send(
        result === 403
          ? "You cannot manage this community."
          : "Check the community and member, then refresh.",
      );
  res.json(result);
};
