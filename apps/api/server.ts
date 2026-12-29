import express from "express";
import next from "next";
import { accounts } from "./accounts";
import { mountCampus } from "./campusRoutes";
import { setupHub } from "./schema";

import {
  adminEmail,
  allowedEmail,
  mail,
  consume,
  security,
  getToken,
  random,
  digest,
  hash,
  cookieName as session,
  sessionCampus,
  validOwnerKey,
  requireCode,
} from "./security";
import { startRooms } from "./rooms";
import { createServer } from "node:http";
import { checkSync, setupSync } from "./sync";
import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import {
  q,
  init,
  isDemo,
  campus,
  campuses,
  matchName,
  collegeName,
  scope,
} from "../../packages/database";
import { prepareDemo } from "./demo";
import { setupEvents } from "./events";
const dev = process.argv.includes("--dev");
Object.assign(process.env, { NODE_ENV: dev ? "development" : "production" });
const port = Number(process.env.PORT || 3000);
const web = next({ dev, dir: "apps/web", port });
const app = express();
app.disable("x-powered-by");
app.get("/events", (_req, res) => res.redirect("/#Features"));
// Only the owner preview exposes the prepackaged source release.
if (isDemo && process.env.CODEX_PREVIEW_HOST) {
  app.get("/apk", (_req, res) => {
    res.set("Cache-Control", "no-store");
    res
      .type("application/vnd.android.package-archive")
      .download("output/QuadMingle.apk");
  });
  app.get("/qa", (_req, res) => {
    res.set("Cache-Control", "no-store");
    res.download("output/QuadMingle-QA.md");
  });
  app.get("/download", (_req, res) => {
    res.set("Cache-Control", "no-store");
    res.download("output/QuadMingle.zip");
  });
}
const str = (n: number) => z.string().trim().max(n);
if (process.env.RENDER || process.env.PROXY_HOPS === "1")
  app.set("trust proxy", 1);
app.get("/health", (_req, res) => res.json({ ok: true }));
let guest = 0;
app.use(
  "/api",
  // Bound database work before authentication. Students behind one campus
  // NAT then get individual API budgets instead of competing for one bucket.
  rateLimit({ windowMs: 60000, limit: 1800 }),
  express.json({ limit: "6mb" }),
  async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    const origin = req.headers.origin;
    if (origin && !URL.canParse(origin)) return res.sendStatus(403);
    if (
      req.method === "POST" &&
      req.is("application/json") &&
      (!req.body || typeof req.body !== "object" || Array.isArray(req.body))
    )
      return res.status(400).send("A JSON object is required.");
    if (
      req.method === "POST" &&
      (!req.is("application/json") ||
        (origin &&
          new URL(origin).host !== req.headers.host &&
          !(
            process.env.CODEX_PREVIEW_HOST &&
            origin === "https://" + process.env.CODEX_PREVIEW_HOST
          )))
    )
      return res.sendStatus(403);
    if (
      req.method === "POST" &&
      ["/login", "/register", "/code", "/recover"].includes(
        req.path.toLowerCase().replace(/\/$/, ""),
      )
    ) {
      const name = collegeName.parse(req.body.college);
      const selected = campuses.find(
        (c) => matchName(c.name) === matchName(name),
      );
      if (!selected)
        return res
          .status(400)
          .send(
            "This college is not available yet. Check the name and try again.",
          );
      return scope.run(selected, next);
    }
    return scope.run(sessionCampus(req.headers.cookie), next);
  },
  async (req, res, next) => {
    const token = getToken(req.headers.cookie);
    const [user] = await q<{
      uid: number;
      email: string;
      verified: boolean;
      owner_setup: boolean;
    }>(
      "select uid,email,verified,owner_setup from sessions join users on users.id=sessions.uid where token=$1 and expires>now() and not suspended",
      token,
    );
    const uid =
      user && (!requireCode || (user.verified && allowedEmail(user.email)))
        ? user.uid
        : undefined;
    res.locals = {
      token,
      uid,
      admin: !!(
        uid &&
        adminEmail &&
        (user.verified || user.owner_setup) &&
        user.email === adminEmail
      ),
      guest: uid === guest,
    };
    next();
  },
);
app.use(
  "/api",
  rateLimit({
    windowMs: 60000,
    limit: 360,
    keyGenerator: (req, res) =>
      res.locals.uid
        ? "user:" + campus().id + ":" + res.locals.uid
        : "ip:" + ipKeyGenerator(req.ip || "127.0.0.1"),
  }),
);
app.use("/api", security);
async function sign(req: express.Request, res: express.Response, user: number) {
  const t = campus().id + "." + random();
  await q("insert into sessions(token,uid) values($1,$2)", digest(t), user);
  await q("insert into cc_visits(uid) values($1) on conflict do nothing", user);
  res
    .cookie(session, t, {
      httpOnly: true,
      sameSite: "lax",
      secure:
        req.secure ||
        req.headers["x-forwarded-proto"] === "https" ||
        req.headers.origin?.startsWith("https://"),
      maxAge: 604800000,
    })
    .json(true);
}
app.post(
  ["/api/login", "/api/register", "/api/demo"],
  // One address can represent a whole hostel. Count all attempts, and
  // separately throttle failures and attempts against an individual account.
  rateLimit({ windowMs: 60000, limit: 60 }),
  rateLimit({ windowMs: 60000, limit: 24, skipSuccessfulRequests: true }),
  rateLimit({
    windowMs: 60000,
    limit: 8,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => {
      const email: unknown = req.body?.email;
      return (
        ipKeyGenerator(req.ip || "127.0.0.1") +
        ":" +
        digest(
          typeof email === "string"
            ? email.slice(0, 254).trim().toLowerCase()
            : "",
        )
      );
    },
  }),
  async (req, res) => {
    const path = req.path.toLowerCase().replace(/\/$/, "");
    if (path === "/api/demo") {
      if (!isDemo || !guest) return res.sendStatus(404);
      z.object({}).strict().parse(req.body);
      return sign(req, res, guest);
    }
    const credentials = z
      .object({
        email: z.string().trim().email().max(254).toLowerCase(),
        college: collegeName,
        password: z.string().min(8).max(128),
      })
      .strict();
    const signup = credentials.extend({
      name: str(60).min(1),
      code: z
        .string()
        .regex(/^\d{6}$/)
        .optional(),
      setupKey: z.string().max(256).optional(),
    });
    const input = (
      path === "/api/register"
        ? signup
        : credentials
            .extend({ newPassword: z.string().min(8).max(128).optional() })
            .strict()
    ).parse(req.body);
    const { email, password } = input;
    if (matchName(input.college) !== matchName(campus().name))
      return res.sendStatus(400);
    if ("name" in input) {
      const { name, code, setupKey } = signup.parse(input);
      const reserved = !!adminEmail && email === adminEmail;
      if (
        (reserved && !requireCode && !validOwnerKey(setupKey)) ||
        (setupKey && !reserved)
      )
        return res.status(403).send("Check your email or private setup key.");
      if (requireCode && !(await consume(email, "register", code)))
        return res
          .status(400)
          .send(
            "Use the code sent to your campus email. Codes expire after 10 minutes.",
          );
      const salt = random();
      const [user] = await q<{ id: number }>(
        "insert into users(name,email,password,verified,college,owner_setup) values($1,$2,$3,$4,$5,$6) returning id",
        name,
        email,
        salt + ":" + (await hash(password, salt)).toString("hex"),
        requireCode,
        campus().name,
        reserved && !requireCode,
      );
      return sign(req, res, user.id);
    }
    const [user] = await q<{
      id: number;
      password: string;
      verified: boolean;
      suspended: boolean;
      first_login: boolean;
      expired: boolean;
    }>(
      "select id,password,verified,suspended,first_login,suspended_until<=now() expired from users where email=$1",
      email,
    );
    const [salt, key] = (
      user?.password || random() + ":" + random() + random()
    ).split(":");
    if (
      !timingSafeEqual(await hash(password, salt), Buffer.from(key, "hex")) ||
      !user
    )
      return res.status(401).send("Check your email and password.");
    if (user.suspended && user.expired) {
      const updated = await q(
        "update users set suspended=false,suspended_until=null where id=$1 and suspended_until<=now() returning id",
        user.id,
      );
      if (updated.length) user.suspended = false;
    }
    if (user.suspended)
      return res
        .status(403)
        .send("Account access paused. Contact your campus administrator.");
    if (requireCode && (!user.verified || !allowedEmail(email)))
      return res
        .status(403)
        .send("Verify your campus email via password recovery.");
    if (user.first_login) {
      if (!input.newPassword || input.newPassword === password)
        return res
          .status(428)
          .send(
            "Choose a different password to finish setting up your account.",
          );
      const fresh = random();
      const updated = await q(
        "update users set password=$2,first_login=false where id=$1 and password=$3 and first_login and not suspended returning id",
        user.id,
        fresh + ":" + (await hash(input.newPassword, fresh)).toString("hex"),
        user.password,
      );
      if (!updated.length) return res.status(409).send("Please sign in again.");
    }
    await sign(req, res, user.id);
  },
);
app.use("/api/manage/accounts", accounts);
app.get("/api/state", checkSync);
mountCampus(app);
app.use(((e: unknown, _req, res, _next) => {
  const code = (e as { code?: string }).code;
  if (code === "23505")
    return res
      .status(409)
      .send("This email or community name is already in use.");
  if (e instanceof z.ZodError || e instanceof SyntaxError || code === "23503")
    return res.status(400).send("Check the length and format of your details.");
  if ((e as { type?: string }).type === "entity.too.large")
    return res.status(413).send("Choose a smaller image.");
  console.error("Request failed", code ?? "image or server error");
  res
    .status(500)
    .send("Could not complete that action. Check any image and try again.");
}) as express.ErrorRequestHandler);
const handle = web.getRequestHandler();
app.use((req, res) => handle(req, res));
async function start() {
  await Promise.all([
    (async () => {
      for (const c of campuses)
        await scope.run(c, async () => {
          await init();
          await prepareDemo();
          await setupEvents();
          await setupHub();
          await setupSync();
        });
    })(),
    web.prepare(),
  ]);
  if (isDemo)
    guest = await scope.run(campuses[0], async () =>
      Number(
        (
          await q<{ name: string }>(
            "select name from demo_features where name like 'guest-%'",
          )
        )[0].name.slice(6),
      ),
    );
  const server = createServer(app);
  startRooms(server);
  server.listen(port, "0.0.0.0", () =>
    console.log("QuadMingle ready on", port),
  );
}
start().catch((err) => {
  console.error(err);
  process.exit(1);
});
