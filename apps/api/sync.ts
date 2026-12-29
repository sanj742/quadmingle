import type { RequestHandler } from "express";
import { campus, db, q } from "../../packages/database";
import { digest } from "./security";

const sections = ["groups", "people", "posts", "messages", "alerts"] as const;
const shared = {
  users: "people",
  follows: "people",
  groups: "groups",
  memberships: "groups",
  posts: "posts",
  comments: "posts",
  actions: "posts",
} as const;

// A revision is invalidated in the same transaction as its write, including
// moderation and cascading deletes. Store no content, credentials or message logs.
export async function setupSync() {
  await db.exec(`
    create index if not exists qm_followers on follows(target);
    create index if not exists qm_members on memberships(gid);
    create index if not exists qm_saves on actions(uid,pid) where kind='save';
    create index if not exists qm_sender_recent on messages(sender,id desc);
    create index if not exists qm_inbox_recent on messages(recipient,id desc);
    create index if not exists qm_reverse_blocks on cc_blocks(target,uid);
    create index if not exists qm_author_posts on posts(uid) where kind <> 'confession';
    create index if not exists qm_author_items on cc_items(uid,kind);
    create index if not exists qm_host_events on cc_events(organizer) where not cancelled;

    create table if not exists qm_revisions(
      part text not null, member int not null, stamp uuid not null default gen_random_uuid(),
      primary key(member,part)
    );
    create or replace function qm_refresh_public() returns trigger language plpgsql as $$
    begin
      insert into qm_revisions(part,member) values(tg_argv[0],0)
        on conflict(member,part) do update set stamp=excluded.stamp;
      return null;
    end $$;
    ${Object.entries(shared)
      .map(
        ([table, part]) =>
          `create or replace trigger qm_refresh after insert or update or delete on ${table}
       for each statement execute function qm_refresh_public('${part}');`,
      )
      .join("\n")}
    create or replace trigger qm_group_visibility after update of paused,archived_at on groups
      for each statement execute function qm_refresh_public('posts');
    create or replace trigger qm_group_alerts after update of paused,archived_at on groups
      for each statement execute function qm_refresh_public('group_visibility');
    create or replace function qm_refresh_member() returns trigger language plpgsql as $$
    declare ids integer[];
    begin
      if tg_table_name='messages' then
        ids := array[old.sender,old.recipient,new.sender,new.recipient];
      elsif tg_table_name='alerts' then
        ids := array[old.uid,new.uid];
      else
        ids := array[old.uid,old.target,new.uid,new.target];
      end if;
      insert into qm_revisions(member,part)
        select id,tg_argv[0] from users where id=any(ids) order by id
        on conflict(member,part) do update set stamp=excluded.stamp;
      return null;
    end $$;
    create or replace trigger qm_refresh after insert or update or delete on messages
      for each row execute function qm_refresh_member('messages');
    create or replace trigger qm_refresh after insert or update or delete on alerts
      for each row execute function qm_refresh_member('alerts');
    create or replace trigger qm_refresh after insert or update or delete on cc_blocks
      for each row execute function qm_refresh_member('privacy');
    create or replace function qm_forget_member() returns trigger language plpgsql as $$
    begin
      delete from qm_revisions where member=old.id;
      return null;
    end $$;
    create or replace trigger qm_forget after delete on users
      for each row execute function qm_forget_member();
  `);
}

// Older clients omit the header and still receive a full snapshot. Always
// authenticate before this check. A different session, campus or block list
// forces replacement, never a merge with another viewer's private state.
export const checkSync: RequestHandler = async (req, res, next) => {
  const since = req.get("X-Quad-Sync");
  const { uid, token, admin, guest } = res.locals;
  if (!uid || !since) return next();
  const changes = await q<{ part: string; stamp: string }>(
    "select part,stamp from qm_revisions where member=$1 or (member=0 and part <> 'alerts')",
    uid,
  );
  const versions = new Map(changes.map((c) => [c.part, c.stamp]));
  const viewer = digest(
    JSON.stringify([
      1,
      campus().id,
      uid,
      token,
      admin,
      guest,
      versions.get("privacy"),
      versions.get("group_visibility"),
    ]),
  ).slice(0, 24);
  const marks = sections.map((s) =>
    digest([viewer, s, versions.get(s)].join(".")).slice(0, 16),
  );
  const current = [viewer, ...marks].join(".");
  if (since === current) {
    res.status(204).end();
    return;
  }
  res.set("X-Quad-Sync", current);
  const previous = since.split(".");
  if (previous.length === sections.length + 1 && previous[0] === viewer) {
    res.set("X-Quad-Delta", "1");
    res.locals.skip = new Set(
      sections.filter((_, i) => marks[i] === previous[i + 1]),
    );
  }
  next();
};
