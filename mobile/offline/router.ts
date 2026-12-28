import { z } from "zod";
// Runs only inside the app's isolated sample database. No network listener.
export const pushKey = "",
  mail = false,
  cookieName = "qm-local";
export const ping = () => {};
export const subscription = z.never();
type Locals = { uid?: number; token: string; guest: boolean; admin: false };
type Input = { body: unknown; method: string; params: Record<string, string> };
class Reply {
  result?: Response;
  statusCode = 200;
  mime = "text/plain";
  constructor(public locals: Locals) {}
  status(n: number) {
    this.statusCode = n;
    return this;
  }
  set() {
    return this;
  }
  attachment() {
    return this;
  }
  type(s: string) {
    this.mime = s;
    return this;
  }
  json(v: unknown) {
    this.type("application/json").send(JSON.stringify(v));
  }
  sendStatus(n: number) {
    this.status(n).send("Unavailable (" + n + ")");
  }
  send(v: string | Uint8Array) {
    this.result = new Response(typeof v === "string" ? v : new Uint8Array(v), {
      status: this.statusCode,
      headers: { "Content-Type": this.mime },
    });
  }
  clearCookie() {
    localStorage.removeItem(cookieName);
  }
}
type Action = (req: Input, res: Reply, next: () => void) => unknown;
export const rateLimit = (): Action => (_q, _s, next) => next();
type Entry = { method: string; path: string; call: Action | OfflineRouter };
class OfflineRouter {
  routes: Entry[] = [];
  use(path: string | Action, call?: Action | OfflineRouter) {
    if (typeof path === "function")
      this.routes.push({ method: "", path: "", call: path });
    else if (call) this.routes.push({ method: "", path, call });
  }
  get(path: string, call: Action) {
    this.routes.push({ method: "GET", path, call });
  }
  post(paths: string | string[], ...calls: Action[]) {
    for (const path of [paths].flat())
      for (const call of calls)
        this.routes.push({ method: "POST", path, call });
  }
  async handle(url: string, req: Input, res: Reply): Promise<void> {
    for (const { method, path, call } of this.routes) {
      if (method && method !== req.method) continue;
      if (!method && path && url !== path && !url.startsWith(path + "/"))
        continue;
      if (call instanceof OfflineRouter) {
        await call.handle(url.slice(path.length) || "/", req, res);
        if (res.result) return;
        continue;
      }
      if (method) {
        const actual = url.split("/"),
          expected = path.split("/");
        if (
          actual.length !== expected.length ||
          expected.some((s, i) => !s.startsWith(":") && s !== actual[i])
        )
          continue;
        req.params = {};
        expected.forEach((s, i) => {
          if (s.startsWith(":")) req.params[s.slice(1)] = actual[i];
        });
      }
      let pass = false;
      await call(req, res, () => {
        pass = true;
      });
      if (!pass || res.result) return;
    }
  }
  async request(url: string, method: string, body: unknown, locals: Locals) {
    const response = new Reply(locals);
    await this.handle(url, { method, body, params: {} }, response);
    return response.result ?? new Response("Unknown action", { status: 404 });
  }
}
export const Router = () => new OfflineRouter();
