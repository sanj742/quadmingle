import { tr } from "./languages";
export type Member = {
  id: number;
  name: string;
  interests: string[];
  following: boolean;
  followers: number;
  bio: string;
  college: string;
  course: string;
  goal: string;
  skills: string;
  avatar: boolean;
  verified: boolean;
  alumni: boolean;
};
export type Group = {
  id: number;
  name: string;
  topic: string;
  photo: number;
  members: number;
  joined: boolean;
  mine?: boolean;
};
export type Mode = "message" | "photo" | "opinion" | "confession";
export type Post = {
  id: number;
  uid: number | null;
  gid: number | null;
  kind: Exclude<Mode, "photo">;
  mine: boolean;
  photo: boolean;
  body: string;
  created: string;
  flags: string[];
  likes: number;
  replies: { uid: number | null; author: boolean; body: string }[] | null;
};
export type Message = {
  id: number;
  sender: number;
  recipient: number;
  created: string;
  body: string;
  seen: boolean;
};
export type Alert = {
  destination?: string;
  id: number;
  actor: number | null;
  pid: number | null;
  created: string;
  body: string;
  seen: boolean;
};
export type State = {
  mail?: boolean;
  colleges?: import("./CollegeField").College[];
  collegeId?: string;
  admin?: boolean;
  demo?: boolean;
  guest?: boolean;
  groups: Group[];
  me?: Member;
  people?: Member[];
  posts?: Post[];
  messages?: Message[];
  alerts?: Alert[];
};
export type Run = (
  name: string,
  data: object,
  done?: () => void,
) => Promise<void>;
export const interests = [
  "Photography",
  "Music",
  "Coding",
  "Sports",
  "Design",
  "Travel",
  "Dance",
  "Writing",
  "Gaming",
  "Startups",
  "Film",
  "Science",
  "Cooking",
  "Reading",
  "Fitness",
  "Business",
];
export const demoGroups = [
  "Shutter Society",
  "Soundwave",
  "Code Collective",
  "Hoop Club",
  "Design Circle",
  "Trail Seekers",
].map((name, i) => ({
  id: i + 1,
  name,
  topic: interests[i],
  photo: [15, 17, 21, 18, 19, 20][i],
  members: 0,
  joined: false,
}));
export function age(iso: string) {
  const date = new Date(iso),
    mins = Math.floor(Math.max(0, Date.now() - date.getTime()) / 60000);
  return mins < 1
    ? tr("Just now")
    : mins < 60
      ? mins + "m ago"
      : mins < 1440
        ? Math.floor(mins / 60) + "h ago"
        : date.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          });
}
