import { AsyncLocalStorage } from "node:async_hooks";
import { z } from "zod";
import { PGlite } from "@electric-sql/pglite";
import { Pool, type PoolClient } from "pg";
export const isDemo = process.argv.includes("--demo");
export const remote = !isDemo && !!process.env.DATABASE_URL;
if (!isDemo && process.env.RENDER && !remote)
  throw Error("Set DATABASE_URL before starting on Render.");
interface Connection {
  query<T extends Record<string, unknown> = Record<string, unknown>>(
    sql: string,
    args?: unknown[],
  ): Promise<{ rows: T[] }>;
  exec(sql: string): Promise<unknown>;
}
interface Store extends Connection {
  transaction<T>(task: (tx: Connection) => Promise<T>): Promise<T>;
}
function postgres(url: string): Store {
  const pool = new Pool({
    connectionString: url,
    max: 5,
    connectionTimeoutMillis: 15000,
  });
  pool.on("error", () => console.error("PostgreSQL connection closed"));
  function connect(client: Pool | PoolClient): Connection {
    return {
      query: async <T extends Record<string, unknown>>(
        text: string,
        args?: unknown[],
      ) => ({ rows: (await client.query<T>(text, args)).rows }),
      exec: async (sql) => client.query(sql),
    };
  }
  return {
    ...connect(pool),
    async transaction(task) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await task(connect(client));
        await client.query("COMMIT");
        return result;
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    },
  };
}
// College names only select a configured store. Requests never supply paths or URLs.
export const collegeName = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .transform((s) => s.normalize("NFKC").trim().replace(/\s+/gu, " "))
  .pipe(z.string().min(2).max(120));
export function matchName(s: string) {
  return collegeName.parse(s).toLowerCase();
}
const entry = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9-]{0,38}$/),
    name: collegeName,
    databaseUrl: z
      .string()
      .regex(/^postgres(ql)?:\/\//)
      .optional(),
    domains: z
      .array(
        z
          .string()
          .trim()
          .toLowerCase()
          .regex(/^[a-z0-9.-]+$/),
      )
      .optional(),
  })
  .strict();
if (remote && !process.env.CAMPUS_NAME)
  throw Error("Set CAMPUS_NAME to the official name of the first college.");
const primary = entry.parse({
  id: "main",
  name: isDemo
    ? "Northbridge University"
    : process.env.CAMPUS_NAME || "Northbridge University",
  databaseUrl: remote ? process.env.DATABASE_URL : undefined,
  domains: isDemo
    ? []
    : (process.env.CAMPUS_DOMAINS || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
});
function additional() {
  if (isDemo || !process.env.EXTRA_CAMPUSES) return [];
  try {
    return z.array(entry).max(30).parse(JSON.parse(process.env.EXTRA_CAMPUSES));
  } catch {
    throw Error("Invalid EXTRA_CAMPUSES configuration.");
  }
}
type Campus = { id: string; name: string; domains: string[]; store: Store };
export const campuses: Campus[] = [];
const local = isDemo ? "./demo-data" : process.env.DATA_DIR || "./data";
for (const c of [primary, ...additional()]) {
  if (
    campuses.some(
      (other) =>
        other.id === c.id || matchName(other.name) === matchName(c.name),
    )
  )
    throw Error("Each campus needs a distinct ID and name.");
  if (remote !== Boolean(c.databaseUrl))
    throw Error("Configure a separate database URL for each hosted college.");
  const store: Store = c.databaseUrl
    ? postgres(c.databaseUrl)
    : new PGlite(c.id === "main" ? local : local + "-" + c.id);
  campuses.push({ id: c.id, name: c.name, domains: c.domains ?? [], store });
}
export const scope = new AsyncLocalStorage<Campus>();
export function campus() {
  const current = scope.getStore();
  if (!current) throw Error("Missing campus scope");
  return current;
}
export const db: Store = {
  query: (sql, args) => campus().store.query(sql, args),
  exec: (sql) => campus().store.exec(sql),
  transaction: (task) => campus().store.transaction(task),
};
export async function q<
  T extends Record<string, unknown> = Record<string, unknown>,
>(sql: string, ...args: unknown[]) {
  return (await db.query<T>(sql, args)).rows;
}
export { init } from "./schema";
