import { PGlite } from "@electric-sql/pglite";
export const isDemo = true;
export const campuses = [
  { name: "Northbridge University", id: "main", domains: [] },
];
export const campus = () => campuses[0];
export const matchName = (s: string) =>
  s.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
export const db = new PGlite("idb://quad-pilot-1");
export async function q<
  T extends Record<string, unknown> = Record<string, unknown>,
>(sql: string, ...args: unknown[]) {
  return (await db.query<T>(sql, args)).rows;
}
