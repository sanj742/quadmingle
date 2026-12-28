import type { State, Member } from "./types";
export type Kind =
  | "squad"
  | "market"
  | "opportunity"
  | "study"
  | "room"
  | "story"
  | "poll"
  | "place";
export type Item = {
  id: number;
  title: string;
  body: string;
  uid: number;
  kind: Kind;
  price: number;
  created: string;
  expires: string | null;
  closed: boolean;
  category: string;
  capacity: number;
  options: string[];
  members: number[];
  requests: number[];
  status: "accepted" | "pending" | null;
  link: string;
  mime: string | null;
  vote: number | null;
  votes: Record<string, number> | null;
  saved: boolean;
  lat: number | null;
  lng: number | null;
};
export type Snapshot = {
  items: Item[];
  leaders: { id: number; points: number }[];
  blocks: { id: number; name: string }[];
  pushKey: string;
  enabled: boolean;
  ai: boolean;
};
export type Props = {
  tab: string;
  go: (t: string, g?: number, u?: number) => void;
  data: State & { me: Member };
  reload: () => void;
  announce: (s: string) => void;
};
export async function api<T = boolean>(
  path: string,
  body?: object,
): Promise<T> {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  if (!r.ok)
    throw Error(
      r.status === 429
        ? "Please wait before trying again."
        : r.status === 401
          ? "Please sign in again."
          : (await r.text()).slice(0, 190),
    );
  return r.json();
}
export const asset = (id: number) => "/api/hub/asset/" + id;
export async function report(kind: string, ref: number) {
  const reason = prompt(
    "What should a campus moderator review? Only the reported content and necessary details are shared.",
  );
  if (!reason?.trim()) return false;
  try {
    await api("hub/report", { kind, ref, reason });
    return true;
  } catch (e) {
    alert((e as Error).message);
    return false;
  }
}
export const titles = {
  squad: "Find My Squad",
  market: "Marketplace",
  opportunity: "Opportunities",
  study: "Study Hub",
  room: "Live Rooms",
  story: "Stories",
  poll: "Polls",
  place: "Campus Map",
} as const;
export const kinds = Object.keys(titles) as Kind[];
export const getKind = (tab: string) => kinds.find((k) => titles[k] === tab);
export const extra = [
  "Explore",
  "Leaderboard",
  "Alumni",
  "Assistant",
  "Admin",
  "Settings",
  ...Object.values(titles),
];
export type Action = (
  op: string,
  body: object,
  feedback?: string,
  done?: () => void,
) => Promise<void>;
