import {
  timingSafeEqual,
  randomBytes,
  randomInt,
  createHash,
  scrypt,
} from "node:crypto";
import { promisify } from "node:util";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import {
  q,
  db,
  isDemo,
  campus,
  campuses,
  collegeName,
} from "../../packages/database";
import push from "web-push";
export const hash = async (p: string, s: string) =>
  (await promisify(scrypt)(p, s, 64)) as Buffer;
export const random = () => randomBytes(32).toString("hex");
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export const cookieName = isDemo ? "campus_demo" : "campus";
function sessionValue(cookies?: string) {
  return (
    cookies
      ?.split(/; */)
      .find((s) => s.startsWith(cookieName + "="))
      ?.slice(cookieName.length + 1) || ""
  );
}
export function getToken(cookies?: string) {
  return digest(sessionValue(cookies));
}
export function sessionCampus(cookies?: string) {
  const [id] = sessionValue(cookies).split(".");
  return campuses.find((c) => c.id === id) ?? campuses[0];
}
export const mail =
  !isDemo && !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
export const requireCode = mail;
if (campuses.some((c) => c.domains.length) && !mail)
  throw Error(
    "Set RESEND_API_KEY and MAIL_FROM to enable campus verification.",
  );
export const adminEmail = isDemo
  ? ""
  : process.env.ADMIN_EMAIL?.trim().toLowerCase();
export function validOwnerKey(candidate?: string) {
  const key = process.env.OWNER_SETUP_KEY;
  return !!(
    key &&
    key.length >= 32 &&
    candidate &&
    timingSafeEqual(Buffer.from(digest(key)), Buffer.from(digest(candidate)))
  );
}
export const pushKey =
  !isDemo && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT
    ? process.env.VAPID_PUBLIC_KEY
    : "";
if (pushKey)
  push.setVapidDetails(
    process.env.VAPID_SUBJECT!,
    pushKey,
    process.env.VAPID_PRIVATE_KEY!,
  );
export const security = Router();
const mailSchema = z.string().trim().email().max(254).toLowerCase();
export const allowedEmail = (s: string) =>
  s === adminEmail ||
  !campus().domains.length ||
  campus().domains.includes(s.split("@").pop()!);
const otp = z.string().regex(/^\d{6}$/);
const resetBody = z
  .object({
    college: collegeName,
    email: mailSchema,
    code: otp,
    password: z.string().min(8).max(128),
  })
  .strict();
security.post(
  ["/code", "/recover"],
  rateLimit({ windowMs: 900000, limit: 15 }),
  async (req, res, next) => {
    if (!mail)
      return res
        .status(403)
        .send("Email delivery is not enabled on this installation.");
    if (req.path === "/recover") {
      const { email, code, password } = resetBody.parse(req.body);
      if (!(await consume(email, "recover", code)))
        return res.status(400).send("Invalid or expired code.");
      const salt = random();
      const passwordHash =
        salt + ":" + (await hash(password, salt)).toString("hex");
      await db.transaction(async (tx) => {
        const { rows } = await tx.query<{ id: number }>(
          "update users set password=$2,first_login=false,verified=true where email=$1 returning id",
          [email, passwordHash],
        );
        if (rows.length)
          await tx.query("delete from sessions where uid=$1", [rows[0].id]);
      });
      return res.json(true);
    }
    const { email, purpose } = z
      .object({
        college: collegeName,
        email: mailSchema,
        purpose: z.enum(["register", "recover"]),
      })
      .strict()
      .parse(req.body);
    if (!allowedEmail(email))
      return res.status(403).send("Use your campus email address.");
    if (
      purpose === "recover" &&
      !(await q("select id from users where email=$1", email)).length
    )
      return res.json(true);
    const code = String(randomInt(100000, 1000000)),
      salt = random();
    const inserted = await q(
      "insert into cc_codes(mail,purpose,secret,salt) values($1,$2,$3,$4) on conflict(mail,purpose) do update set secret=$3,salt=$4,attempts=0,created=now() where cc_codes.created<now()-interval '60 seconds' returning created",
      email,
      purpose,
      digest(salt + code),
      salt,
    );
    if (!inserted.length) return res.json(true);
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + process.env.RESEND_API_KEY,
        },
        body: JSON.stringify({
          from: process.env.MAIL_FROM,
          to: [email],
          subject: "Your QuadMingle code · " + campus().name,
          text:
            "Your " +
            (purpose === "register" ? "verification" : "password reset") +
            " code is " +
            code +
            ". It expires in 10 minutes. Do not share this code.",
        }),
      });
      if (!r.ok) throw Error();
    } catch {
      await q(
        "delete from cc_codes where mail=$1 and secret=$2",
        email,
        digest(salt + code),
      );
      return res.status(503).send("Email delivery failed. Please try later.");
    }
    res.json(true);
  },
);
export async function consume(email: string, purpose: string, code: unknown) {
  if (!otp.safeParse(code).success || !allowedEmail(email)) return false;
  return db.transaction(async (tx) => {
    const {
      rows: [row],
    } = await tx.query<{ secret: string; salt: string }>(
      "update cc_codes set attempts=attempts+1 where mail=$1 and purpose=$2 and created>now()-interval '10 minutes' and attempts<5 returning secret,salt",
      [email, purpose],
    );
    if (!row || row.secret !== digest(row.salt + String(code))) return false;
    await tx.query("delete from cc_codes where mail=$1 and purpose=$2", [
      email,
      purpose,
    ]);
    return true;
  });
}
export const subscription = z
  .object({
    endpoint: z
      .string()
      .url()
      .max(1800)
      .refine((s) => {
        const url = new URL(s);
        return (
          url.protocol === "https:" &&
          !url.port &&
          !url.username &&
          !url.password &&
          /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(
            url.hostname,
          )
        );
      }),
    keys: z
      .object({ p256dh: z.string().max(180), auth: z.string().max(100) })
      .strict(),
    expirationTime: z.number().nullable().optional(),
  })
  .strict();
export async function notify(uid: number) {
  if (!pushKey) return;
  const subs = await q<{ token: string; info: push.PushSubscription }>(
    "select p.token,p.info from cc_push p join sessions s on s.token=p.token where s.uid=$1 and s.expires>now()",
    uid,
  );
  for (const sub of subs)
    try {
      await push.sendNotification(
        sub.info,
        JSON.stringify({
          title: "QuadMingle",
          body: "You have new campus activity.",
        }),
        { TTL: 600, timeout: 6000 },
      );
    } catch (e) {
      if ([404, 410].includes((e as { statusCode: number }).statusCode))
        await q("delete from cc_push where token=$1", sub.token);
    }
}
export function ping(uid: number) {
  void notify(uid).catch(() => {});
}
