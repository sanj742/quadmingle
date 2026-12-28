import sharp from "sharp";
import { db, isDemo } from "../../packages/database";
const portraits = [
  [
    "Maya Brooks",
    28,
    "Photography,Design,Travel",
    "I shoot on film and lead photo walks around campus.",
  ],
  [
    "Jordan Ellis",
    33,
    "Coding,Sports,Design",
    "Building a map of quiet study spots. Always up for pickup basketball.",
  ],
  [
    "Anika Roy",
    9,
    "Music,Photography,Travel",
    "I play keys at open mic and record live sets for the campus radio show.",
  ],
  [
    "Alex Morgan",
    4,
    "Design,Travel,Photography",
    "Always looking for new places to sketch and people to hike with.",
  ],
] as const;
const stories = [
  [
    0,
    "Design",
    19,
    "I’m collecting posters for the spring exhibition. Bring a sketch to studio B on Friday!",
  ],
  [
    1,
    "Sports",
    18,
    "We’re two players short for a friendly 3-on-3 at the outdoor court. Anyone free after class?",
  ],
  [
    0,
    "Photography",
    15,
    "Golden hour photo walk this Friday. Meet at the library steps at five. Phone cameras welcome!",
  ],
  [
    1,
    "Coding",
    21,
    "We’re building an app to map quiet study spots. Anyone up for designing a set of icons?",
  ],
  [
    0,
    "Travel",
    20,
    "Our view from the ridge last weekend. We're taking the shorter lake trail on Saturday. Who wants to join?",
  ],
  [
    1,
    "",
    0,
    "Found a set of keys near the library steps. I left them with the front desk. 🔑",
  ],
  [
    0,
    "",
    0,
    "I joined the hiking club for the snacks. Now I’m the one waking everyone up at 5 am for the sunrise hike.",
    "confession",
  ],
  [
    2,
    "",
    0,
    "Our library should stay open late all semester, not just during exams. Who else gets their best work done after dinner?",
    "opinion",
  ],
  [
    2,
    "Music",
    17,
    "Last night’s open mic turned into a campus sing-along. Who’s getting on stage next time? 🎶",
  ],
  [
    1,
    "",
    0,
    "I’ve been taking the long way to class for three weeks just to walk past my crush. Today they took the long way too. 👀",
    "confession",
  ],
] as const;
const img = (id: number) =>
  sharp("apps/web/public/" + id + ".jpg")
    .webp({ quality: 85 })
    .toBuffer();
export async function prepareDemo() {
  if (!isDemo) return;
  await db.transaction(async (tx) => {
    await tx.exec(
      "create table if not exists demo_features(name text primary key)",
    );
    if (
      !(
        await tx.query(
          "insert into demo_features values('campus-v1') on conflict do nothing returning name",
        )
      ).rows.length
    )
      return;
    const ids: number[] = [];
    for (const [name, picture, interests, bio] of portraits) {
      const {
        rows: [user],
      } = await tx.query<{ id: number }>(
        "insert into users(name,college,course,interests,bio,avatar) values ($1,'Northbridge University','Class of 2027',$2,$3,true) returning id",
        [name, interests.split(","), bio],
      );
      ids.push(user.id);
      await tx.query("insert into media values ('avatar',$1,$1,$2)", [
        user.id,
        await img(picture),
      ]);
    }
    const guest = ids[3];
    await tx.query("insert into demo_features values ($1)", ["guest-" + guest]);
    await tx.exec(
      "insert into memberships select u.id,g.id from users u cross join groups g where g.topic=any(u.interests)",
    );
    await tx.query("insert into follows values ($1,$2)", [guest, ids[0]]);
    for (const [i, topic, pic, body, kind] of stories) {
      const {
        rows: [item],
      } = await tx.query<{ id: number }>(
        "insert into posts(uid,gid,body,kind,photo) values($1,(select id from groups where topic=$2 limit 1),$3,$4,$5) returning id",
        [ids[i], topic, body, kind || "message", !!pic],
      );
      const key = item.id;
      if (pic)
        await tx.query("insert into media values('post',$1,$2,$3)", [
          key,
          ids[i],
          await img(pic),
        ]);
      await tx.query(
        "insert into actions select id,$1,'like' from users where id<>$2 and id<>$3",
        [key, ids[i], guest],
      );
      if (topic === "Photography")
        await tx.query("insert into actions values($1,$2,'save')", [
          guest,
          key,
        ]);
      const replies = body.startsWith("I’ve been")
        ? ["This is your sign to say hi!", "Now I need a part two."]
        : kind === "opinion"
          ? ["Yes, even one quiet room until midnight would help."]
          : topic === "Travel"
            ? [
                "Count me in! Where are we meeting?",
                "At the north gate at eight.",
              ]
            : topic === "Music"
              ? ["Signing up for my first set!"]
              : [];
      for (const [j, text] of replies.entries())
        await tx.query("insert into comments(uid,pid,body) values($1,$2,$3)", [
          ids[(i + j + 1) % 3],
          key,
          text,
        ]);
    }
    await tx.query(
      "insert into messages(sender,recipient,body) values($1,$2,'Hey Alex! We’re doing a sunset photo walk this Friday. Want to come along?')",
      [ids[0], guest],
    );
    await tx.query("insert into follows values($1,$2)", [ids[0], guest]);
    await tx.query(
      "insert into alerts(uid,actor,body) values ($1,$2,'started following you')",
      [guest, ids[0]],
    );
  });
}
