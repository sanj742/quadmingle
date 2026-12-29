import { db, isDemo, q } from "../../packages/database";
import sharp from "sharp";
export async function setupHub() {
  await db.exec(`
 alter table users add column if not exists verified boolean not null default false;
 alter table users add column if not exists alumni boolean not null default false;
 alter table users add column if not exists suspended boolean not null default false;
 alter table users add column if not exists joined_at timestamptz not null default now();
 alter table groups add column if not exists paused boolean not null default false;
 alter table groups add column if not exists archived_at timestamptz;
 alter table users add column if not exists first_login boolean not null default false;
 alter table users add column if not exists suspended_until timestamptz;
 create index if not exists qm_temporary_suspensions on users(suspended_until) where suspended_until is not null;
 create index if not exists qm_group_posts on posts(gid);
 alter table alerts add column if not exists destination text;
 create table if not exists cc_codes(mail text,purpose text,secret text,salt text,attempts int default 0,created timestamptz default now(),primary key(mail,purpose));
 create table if not exists cc_push(token text primary key references sessions(token) on delete cascade, info jsonb);
 create table if not exists cc_visits(uid int references users on delete cascade,day date default current_date,primary key(uid,day));
 create table if not exists cc_blocks(uid int references users on delete cascade,target int references users on delete cascade,primary key(uid,target));
 create table if not exists cc_items(
 id serial primary key,uid int references users on delete cascade,kind text not null,title text not null,body text not null default '',category text default '',link text default '',price int default 0,capacity int default 0,options text[] default '{}',created timestamptz default now(),expires timestamptz,closed boolean default false,asset bytea,mime text,lat float8,lng float8);
 create index if not exists cc_items_by_kind on cc_items(kind,id);
 create table if not exists cc_saves(uid int references users on delete cascade,item int references cc_items on delete cascade,primary key(uid,item));
 create table if not exists cc_members(uid int references users on delete cascade,item int references cc_items on delete cascade,status text default 'pending',primary key(uid,item));
 create table if not exists cc_votes(uid int references users on delete cascade,item int references cc_items on delete cascade,choice int, primary key(uid,item));
 create table if not exists cc_chat(id serial primary key,uid int references users on delete cascade,item int references cc_items on delete cascade,body text,created timestamptz default now());
 create index if not exists cc_chat_by_room on cc_chat(item,id);
 create table if not exists cc_reports(id serial primary key,uid int references users on delete cascade,kind text,ref int,reason text,created timestamptz default now(),resolved boolean default false,unique(uid,kind,ref));
 create table if not exists cc_audit(id serial primary key,moderator int references users on delete set null,kind text,ref int,decision text,created timestamptz default now());
 alter table cc_audit add column if not exists reason text;
 insert into cc_reports(uid,kind,ref,reason) select uid,'post',pid,'Reported from feed' from actions where kind='report' on conflict do nothing;
 `);
  await expire();
  setInterval(() => {
    void expire().catch(() => console.error("Expiry sweep failed"));
  }, 600000).unref?.();
  if (!isDemo) return;
  await db.transaction(async (tx) => {
    if (
      !(
        await tx.query(
          "insert into demo_features(name) values('hub-v2') on conflict do nothing returning name",
        )
      ).rows.length
    )
      return;
    const { rows: people } = await tx.query<{ id: number }>(
      "select id from users where email is null order by id limit 4",
    );
    const [m, j, a, g] = people.map((v) => v.id);
    await tx.query(
      "update users set verified=true,alumni=id=$1 where email is null",
      [j],
    );
    await tx.query(
      "update users set course='Computer Science · Class of 2023',goal='Happy to mentor students preparing for their first internship.' where id=$1",
      [j],
    );
    async function seed(
      user: number,
      kind: string,
      title: string,
      body: string,
      category: string,
      img = 0,
      price = 0,
      capacity = 0,
      options: string[] = [],
    ) {
      const asset = img
        ? await sharp("apps/web/public/" + img + ".jpg")
            .resize({ width: 1000, withoutEnlargement: true })
            .webp()
            .toBuffer()
        : null;
      const {
        rows: [row],
      } = await tx.query<{ id: number }>(
        `insert into cc_items(uid,kind,title,body,category,asset,mime,price,capacity,options,expires) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,case when $2='story' then now()+interval '24 hours' when $2='room' then now()+interval '24 hours' when $2='poll' then now()+interval '7 days' end) returning id`,
        [
          user,
          kind,
          title,
          body,
          category,
          asset,
          img ? "image/webp" : null,
          price,
          capacity,
          options,
        ],
      );
      return row.id;
    }
    await seed(a, "story", "Sound check at the amphitheatre", "", "", 17);
    await seed(j, "story", "One last game before sunset", "", "", 18);
    await seed(m, "story", "A morning above the clouds", "", "", 20);
    await seed(m, "story", "In the studio today", "", "", 19);
    const one = await seed(
      j,
      "squad",
      "Build a campus app in 48 hours",
      "We have a backend engineer and a designer. Looking for a frontend dev and a storyteller for the weekend hackathon.",
      "Coding",
      0,
      0,
      4,
    );
    await tx.query("insert into cc_members values ($1,$2,'accepted')", [
      m,
      one,
    ]);
    await seed(
      m,
      "squad",
      "Sunday photo walk",
      "Meet by the north gate at 7 AM. Bring any camera, including your phone.",
      "Photography",
      0,
      0,
      6,
    );
    const mine = await seed(
      g,
      "squad",
      "Sketchbook club",
      "Draw a new corner of campus together every Thursday.",
      "Design",
      0,
      0,
      5,
    );
    await tx.query(
      "insert into cc_members values ($1,$3,'pending'),($2,$3,'accepted')",
      [a, m, mine],
    );
    await tx.query(
      "insert into cc_chat(uid,item,body) values ($1,$2,'I can bring spare pencils and paper!')",
      [m, mine],
    );
    await seed(
      m,
      "market",
      "Mirrorless camera kit",
      "Includes a 35 mm lens and two batteries. Collect at the library.",
      "Rent",
      15,
      350,
    );
    await seed(
      j,
      "market",
      "Outdoor basketball",
      "Barely used. Happy to meet at the court.",
      "Sell",
      18,
      650,
    );
    await seed(
      a,
      "market",
      "Design poster prints",
      "Swap for art supplies or sketchbooks.",
      "Swap",
      19,
    );
    await seed(
      j,
      "opportunity",
      "Frontend developer intern",
      "Join a student-led lab building accessible tools for the campus library. Send Jordan your portfolio.",
      "Internship",
    );
    await seed(
      m,
      "opportunity",
      "Student arts grant",
      "Pitch a creative project for this semester. Ask Maya for the application brief.",
      "Scholarship",
    );
    await seed(
      a,
      "study",
      "Audio production basics",
      "Sample rate measures how often audio is measured. Bit depth sets amplitude precision. Record at 48 kHz for video and leave headroom to prevent clipping.",
      "Notes",
    );
    await seed(
      j,
      "study",
      "Frontend patterns",
      "Start with HTML semantics and then explore CSS layouts in the MDN learning guides.",
      "Resource",
    );
    await tx.query(
      "update cc_items set link='https://developer.mozilla.org/en-US/docs/Learn_web_development' where kind='study' and uid=$1",
      [j],
    );
    const p = await seed(
      m,
      "poll",
      "What should we host this Friday?",
      "The winning idea goes to the student council.",
      "Campus",
      0,
      0,
      0,
      ["Open mic", "Movie night", "Night market"],
    );
    await tx.query("insert into cc_votes values ($1,$3,0),($2,$3,1)", [
      j,
      a,
      p,
    ]);
    await seed(
      a,
      "room",
      "Open mic green room",
      "Meet the musicians and suggest a song for the next show.",
      "Music",
    );
    for (const [name, desc, topic] of [
      ["Student centre terrace", "Open air stage above the café", "Arts"],
      ["Design studio B", "Print lab and student exhibitions", "Arts"],
      ["North gate", "Meet here for trail walks", "Outdoors"],
      ["Outdoor courts", "Basketball and evening games", "Sports"],
      ["Makerspace 04", "Hardware lab and hackathons", "Study"],
      ["Central library", "Quiet floor upstairs, group rooms below", "Study"],
    ])
      await seed(m, "place", name, desc, topic);
  });
}
async function expire() {
  if (
    (await q("select 1 from users where suspended_until<=now() limit 1")).length
  )
    await q(
      "update users set suspended=false,suspended_until=null where suspended_until<=now()",
    );
  await db.transaction(async (tx) => {
    const { rows } = await tx.query<{ id: number }>(
      "select id from groups where archived_at<=now()-interval '30 days' order by id for update",
    );
    for (const { id } of rows) {
      await tx.query(
        "delete from media where kind='post' and ref in (select id from posts where gid=$1)",
        [id],
      );
      await tx.query("delete from posts where gid=$1", [id]);
      await tx.query("delete from memberships where gid=$1", [id]);
      await tx.query("delete from groups where id=$1", [id]);
    }
  });
  await q(
    "delete from cc_items where kind in ('story','room') and expires<=now()",
  );
  await q("delete from cc_codes where created<now()-interval '10 minutes'");
  await q("delete from sessions where expires<=now()");
}
