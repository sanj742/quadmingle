import { db, q, campus, matchName } from "./index";
export async function init() {
  await db.exec(
    "create table if not exists qm_campus(singleton boolean primary key default true check(singleton), campus_id text not null, name text not null)",
  );
  await q(
    "insert into qm_campus(campus_id,name) values($1,$2) on conflict do nothing",
    campus().id,
    campus().name,
  );
  const [bound] = await q<{ campus_id: string; name: string }>(
    "select campus_id,name from qm_campus",
  );
  if (
    bound.campus_id !== campus().id ||
    matchName(bound.name) !== matchName(campus().name)
  )
    throw Error(
      "This database is already assigned to a different college. Use a separate database.",
    );

  await db.exec(`
create table if not exists users(id serial primary key,email text unique,name text not null,password text,college text default '',bio text default '',interests text[] default '{}',skills text default '',goal text default '',course text default '',avatar boolean default false);
create table if not exists sessions(token text primary key,uid int references users on delete cascade,expires timestamptz default now()+interval '7 days');
create table if not exists groups(id serial primary key,name text unique,topic text,photo int,owner_id int references users on delete set null);
create table if not exists memberships(uid int references users on delete cascade,gid int references groups,primary key(uid,gid));
create table if not exists posts(id serial primary key,uid int references users on delete cascade,gid int references groups,body text not null,created timestamptz default now(),photo boolean default false,kind text not null default 'message' check (kind in ('message','opinion','confession') and (kind <> 'confession' or (gid is null and photo is false))));
create table if not exists actions(uid int references users on delete cascade,pid int references posts on delete cascade,kind text,primary key(uid,pid,kind));
create table if not exists comments(id serial primary key,uid int references users on delete cascade,pid int references posts on delete cascade,body text);
create table if not exists follows(uid int references users on delete cascade,target int references users on delete cascade,primary key(uid,target));
create table if not exists media(kind text,ref int,uid int references users on delete cascade,content bytea,primary key(kind,ref));
create table if not exists messages(id serial primary key, sender int references users on delete cascade, recipient int references users on delete cascade, body text not null, created timestamptz default now(),seen boolean default false);
create table if not exists alerts(id serial primary key,uid int references users on delete cascade, actor int references users on delete cascade, pid int references posts on delete cascade, body text,created timestamptz default now(), seen boolean default false);
create index if not exists replies_by_post on comments(pid,id);
create index if not exists reactions_by_post on actions(pid,kind);
create index if not exists alerts_user on alerts(uid,id);
create index if not exists messages_recipient on messages(recipient,id);
create index if not exists messages_sender on messages(sender,id);
create table if not exists qm_starters (singleton boolean primary key check(singleton));
with first_run as (insert into qm_starters values(true) on conflict do nothing returning singleton)
insert into groups(name,topic,photo) select seed.* from first_run cross join (values ('Shutter Society','Photography',15),('Soundwave','Music',17),('Code Collective','Coding',21),('Hoop Club','Sports',18),('Design Circle','Design',19),('Trail Seekers','Travel',20)) as seed(name,topic,photo) on conflict do nothing;
alter table users add column if not exists owner_setup boolean not null default false;
delete from sessions where expires<=now();
`);
  await q(
    "update users set college=$1 where college is distinct from $1",
    campus().name,
  );
}
