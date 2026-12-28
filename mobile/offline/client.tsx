import { createRoot } from "react-dom/client";
import { z } from "zod";
import { q, campus, matchName, db } from "./db";
import { Router, cookieName } from "./router";
import { init } from "../../packages/database/schema";
import { prepareDemo } from "../../apps/api/demo";
import { setupHub } from "../../apps/api/schema";
import { setupEvents } from "../../apps/api/events";
import { mountCampus } from "../../apps/api/campusRoutes";
import Page from "../../apps/web/app/page";
import { demoGroups } from "../../apps/web/app/types";
import "@fontsource-variable/plus-jakarta-sans";
import "../../apps/web/app/style.css";
import "../../apps/web/app/events.css";
import "leaflet/dist/leaflet.css";
import "../../apps/web/app/hub.css";
import "../../apps/web/app/quad.css";
import "./local.css";

const app = Router();
// esbuild substitutes the in-process router when compiling the shared campus routes.
mountCampus(app as unknown as Parameters<typeof mountCampus>[0]);
const nativeFetch = window.fetch.bind(window);
const json = (v: unknown) => Response.json(v);
const fail = (s: string, status = 400) => new Response(s, { status });
const token = () => crypto.randomUUID().replaceAll("-", "");
async function derive(pw: string, salt: string) {
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    bytes.encode(pw),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: bytes.encode(salt),
      iterations: 600000,
      hash: "SHA-256",
    },
    key,
    256,
  );
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
const credentials = z
  .object({
    college: z.string().trim().min(2).max(120),
    email: z.string().trim().email().toLowerCase().max(254),
    password: z.string().min(8).max(128),
  })
  .strict();
const signup = credentials.extend({ name: z.string().trim().min(1).max(60) });
async function login(path: string, body: unknown, guest: number) {
  let uid = guest;
  if (path === "/api/demo") {
    z.object({}).strict().parse(body);
  } else {
    const input = (path === "/api/register" ? signup : credentials).parse(body);
    if (matchName(input.college) !== matchName(campus().name))
      return fail(
        "This college is not available yet. Check the name and try again.",
      );
    if (path === "/api/register") {
      const salt = token();
      const [created] = await q<{ id: number }>(
        "insert into users(name,email,password,college) values($1,$2,$3,$4) returning id",
        signup.parse(input).name,
        input.email,
        salt + ":" + (await derive(input.password, salt)),
        campus().name,
      );
      uid = created.id;
    } else {
      const [user] = await q<{ id: number; password: string }>(
        "select id,password from users where email=$1 and not suspended",
        input.email,
      );
      const [salt, key] = (user?.password || token() + ":").split(":");
      if ((await derive(input.password, salt)) !== key || !user)
        return fail("Check your email and password.", 401);
      uid = user.id;
    }
  }
  const id = token();
  await q("insert into sessions(token,uid) values($1,$2)", id, uid);
  localStorage.setItem(cookieName, id);
  return json(true);
}
const progress = document.getElementById("notice")!;
async function boot() {
  await db.waitReady;
  await init();
  await prepareDemo();
  await setupEvents();
  await setupHub();
  const [g] = await q<{ name: string }>(
    "select name from demo_features where name like 'guest-%'",
  );
  progress.textContent = "On-device demo";
  return Number(g.name.slice(6));
}
let launch: Promise<number> | undefined;
function start() {
  if (!launch) {
    progress.textContent = "Preparing your demo…";
    launch = boot().catch((err) => {
      progress.textContent = "Demo unavailable · Reload";
      console.error(err);
      throw err;
    });
    void launch.catch(() => {});
  }
  return launch;
}
progress.onclick = () => {
  if (progress.textContent?.includes("unavailable")) location.reload();
};
async function request(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const url = new URL(
    input instanceof Request ? input.url : String(input),
    location.href,
  );
  if (url.origin !== location.origin || !url.pathname.startsWith("/api/"))
    return nativeFetch(input, init);
  const path = url.pathname,
    method = init?.method || "GET";
  try {
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : {};
    const id = localStorage.getItem(cookieName) || "";
    if (path === "/api/state" && !id)
      return json({
        groups: demoGroups,
        demo: true,
        colleges: [campus()],
        mail: false,
      });
    const guest = await start();
    if (
      method === "POST" &&
      ["/api/register", "/api/login", "/api/demo"].includes(path)
    )
      return await login(path, body, guest);
    const [member] = await q<{ uid: number }>(
      "select uid from sessions join users on users.id=uid where token=$1 and expires>now() and not suspended",
      id,
    );
    if (!member) localStorage.removeItem(cookieName);
    return await app.request(path, method, body, {
      uid: member?.uid,
      token: id,
      guest: member?.uid === guest,
      admin: false,
    });
  } catch (e) {
    if (e instanceof z.ZodError)
      return fail("Check the length and format of your details.");
    if ((e as { code?: string })?.code === "23505")
      return fail("This email or community name is already in use.", 409);
    console.error(e);
    return fail(
      "Unable to complete this action on the device. Check your storage and retry.",
      500,
    );
  }
}
window.fetch = request;
createRoot(document.getElementById("app")!).render(<Page />);
setTimeout(start, 180);
