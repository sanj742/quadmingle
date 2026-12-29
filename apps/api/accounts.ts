import { Router } from "express";
import { z } from "zod";
import { db, q, campus } from "../../packages/database";
import { adminEmail, hash, random, mail } from "./security";
export const accounts = Router();
accounts.use((_, res, next) => {
  if (!res.locals.admin) return res.sendStatus(403);
  next();
});
const id = z.number().int().positive().max(2147483647);
const reason = z.string().trim().min(1).max(250);
const manage = z.discriminatedUnion("op", [
  z
    .object({
      op: z.literal("add"),
      name: z.string().trim().min(1).max(60),
      email: z.string().trim().email().max(254).toLowerCase(),
    })
    .strict(),
  z
    .object({
      op: z.literal("delete"),
      id,
      confirm: z.string().trim().toLowerCase().min(1).max(254),
    })
    .strict(),
  z
    .object({
      op: z.literal("suspend"),
      id,
      days: z.union([z.literal(1), z.literal(7), z.literal(30), z.literal(0)]),
      reason,
    })
    .strict(),
  z.object({ op: z.literal("warn"), id, reason }).strict(),
  z.object({ op: z.enum(["restore", "logout"]), id }).strict(),
]);
accounts.get("/", async (req, res) => {
  const { term, page } = z
    .object({
      term: z.string().trim().max(254).default(""),
      page: z.coerce.number().int().min(0).max(100000).default(0),
    })
    .strict()
    .parse(req.query);
  const students = await q(
    `select id,name,email,suspended,suspended_until,joined_at,verified,owner_setup or id=$1 as protected,
 count(*) over()::int as total from users where $2='' or position(lower($2) in lower(name||' '||coalesce(email,'')))>0 or id::text=$2
 order by suspended desc,id desc limit 20 offset $3`,
    res.locals.uid,
    term,
    page * 20,
  );
  res.json({ students, mail });
});
accounts.post("/", async (req, res) => {
  const a = manage.parse(req.body),
    mod = res.locals.uid;
  if (a.op === "add" && (mail || a.email === adminEmail))
    return res
      .status(409)
      .send("Use the verified registration form or select a different email.");
  const temporary = a.op === "add" ? random().slice(0, 20) : "";
  const salt = random();
  const stored = temporary
    ? salt + ":" + (await hash(temporary, salt)).toString("hex")
    : "";
  const ok = await db.transaction(async (tx) => {
    let ref: number;
    let decision: string = a.op;
    if (a.op === "add") {
      const {
        rows: [person],
      } = await tx.query<{ id: number }>(
        "insert into users(name,email,password,college,first_login) values($1,$2,$3,$4,true) returning id",
        [a.name, a.email, stored, campus().name],
      );
      ref = person.id;
    } else {
      ref = a.id;
      const {
        rows: [u],
      } = await tx.query<{ email: string; owner_setup: boolean }>(
        "select email,owner_setup from users where id=$1 for update",
        [ref],
      );
      if (!u || ref === mod || u.owner_setup || u.email === adminEmail)
        return false;
      if (a.op === "delete") {
        if (a.confirm !== u.email) return false;
        await tx.query("delete from users where id=$1", [ref]);
      } else if (a.op === "warn") {
        await tx.query("insert into alerts(uid,actor,body) values($1,$2,$3)", [
          ref,
          mod,
          "Campus warning · " + a.reason,
        ]);
      } else if (a.op === "restore") {
        await tx.query(
          "update users set suspended=false,suspended_until=null where id=$1",
          [ref],
        );
      } else {
        if (a.op === "suspend") {
          await tx.query(
            "update users set suspended=true,suspended_until=case when $2::int=0 then null else now()+$2::int*interval '24 hours' end where id=$1",
            [ref, a.days],
          );
          decision = a.days
            ? "suspend · " + a.days + "d"
            : "suspend · indefinite";
        }
        await tx.query("delete from sessions where uid=$1", [ref]);
      }
    }
    await tx.query(
      "insert into cc_audit(moderator,kind,ref,decision,reason) values($1,'user',$2,$3,$4)",
      [mod, ref, decision, "reason" in a ? a.reason : null],
    );
    return true;
  });
  if (!ok)
    return res
      .status(409)
      .send("Account is protected, missing or the email does not match.");
  res.json(temporary ? { temporary } : { ok: true });
});
