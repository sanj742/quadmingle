import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { db, isDemo } from "../../packages/database";

const eventInput = z
  .object({
    op: z.literal("create"),
    title: z.string().trim().min(1).max(80),
    topic: z.enum(["Music", "Travel", "Design", "Coding", "Sports"]),
    when: z.string().datetime(),
    venue: z.string().trim().min(1).max(100),
    description: z.string().trim().min(1).max(650),
    minutes: z
      .number()
      .int()
      .refine((n) => [30, 45, 60, 90, 120, 180].includes(n)),
    capacity: z.number().int().min(1).max(500),
  })
  .strict();

const command = z.union([
  eventInput,
  z
    .object({
      op: z.enum(["join", "leave", "cancel"]),
      id: z.number().int().positive(),
    })
    .strict(),
]);

export async function setupEvents() {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS cc_events (
      id SERIAL PRIMARY KEY,
      organizer INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL, topic TEXT NOT NULL, starts TIMESTAMPTZ NOT NULL,
      minutes INTEGER NOT NULL CHECK (minutes BETWEEN 1 AND 180),
      capacity INTEGER NOT NULL CHECK (capacity BETWEEN 1 AND 500),
      venue TEXT NOT NULL, description TEXT NOT NULL,
      cancelled BOOLEAN NOT NULL DEFAULT false,
      demo BOOLEAN NOT NULL DEFAULT false
    );
    CREATE TABLE IF NOT EXISTS cc_bookings (
      ticket BIGSERIAL PRIMARY KEY,
      eid INTEGER NOT NULL REFERENCES cc_events(id) ON DELETE CASCADE,
      uid INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(eid,uid)
    );
    CREATE INDEX IF NOT EXISTS cc_ticket_order ON cc_bookings(eid,ticket);
    CREATE INDEX IF NOT EXISTS cc_upcoming ON cc_events(starts);
  `);
  if (!isDemo) return;
  await db.transaction(async (tx) => {
    const installed = await tx.query(
      "INSERT INTO demo_features(name) VALUES ('events-v1') ON CONFLICT DO NOTHING RETURNING name",
    );
    if (!installed.rows.length) return;
    const { rows: people } = await tx.query<{ id: number }>(
      "SELECT id FROM users WHERE id>0 AND email IS NULL ORDER BY id LIMIT 3",
    );
    if (people.length !== 3) return;
    const starters: [
      number,
      string,
      string,
      string,
      string,
      number,
      number,
      number,
    ][] = [
      [
        2,
        "Music",
        "Rooftop unplugged",
        "Student centre terrace",
        "Six acoustic sets under the stars. Bring a friend or take a turn at the mic.",
        1,
        90,
        6,
      ],
      [
        0,
        "Travel",
        "Sunrise trail walk",
        "North gate",
        "Bring water for an easy four-kilometre walk to the ridge.",
        2,
        120,
        2,
      ],
      [
        1,
        "Coding",
        "Build a campus app",
        "Makerspace 04",
        "Bring your laptop and build a prototype with a small team.",
        3,
        120,
        18,
      ],
      [
        0,
        "Design",
        "Poster print lab",
        "Design studio B",
        "Design a gig poster. Paper and inks provided.",
        4,
        90,
        12,
      ],
      [
        1,
        "Sports",
        "3×3 after class",
        "East court",
        "Come solo or bring a team. Everyone gets court time.",
        5,
        60,
        15,
      ],
    ];
    for (const [
      index,
      topic,
      title,
      venue,
      description,
      day,
      minutes,
      cap,
    ] of starters) {
      const host = people[index].id;
      const when = new Date();
      when.setUTCDate(when.getUTCDate() + day);
      when.setUTCHours(topic === "Travel" ? 1 : 12, 30, 0, 0);
      const {
        rows: [event],
      } = await tx.query<{ id: number }>(
        "INSERT INTO cc_events (organizer,title,venue,description,topic,starts,minutes,capacity,demo) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,true) RETURNING id",
        [
          host,
          title,
          venue,
          description,
          topic,
          when.toISOString(),
          minutes,
          cap,
        ],
      );
      for (const p of people)
        if (p.id !== host)
          await tx.query("INSERT INTO cc_bookings(eid,uid) VALUES ($1,$2)", [
            event.id,
            p.id,
          ]);
    }
  });
}

// Only the viewer's own queue position leaves the server.
const query = `
  WITH upcoming AS (
    SELECT * FROM cc_events WHERE starts>now()
  ), places AS (
    SELECT b.eid,b.uid,row_number() OVER(PARTITION BY b.eid ORDER BY b.ticket) AS place
    FROM cc_bookings b JOIN upcoming e ON e.id=b.eid
  ), seats AS (
    SELECT eid,count(*)::int AS total,
      coalesce(max(place) FILTER (WHERE uid=$1),0)::int AS mine
    FROM places GROUP BY eid
  )
  SELECT e.id,e.title,e.topic,e.starts AS "when",e.venue,e.description,e.minutes,
         e.capacity,e.cancelled,e.demo,u.name AS host,e.organizer=$1 AS hosting,
         least(e.capacity,coalesce(s.total,0)) AS taken,coalesce(s.mine,0) AS position
    FROM upcoming e JOIN users u ON u.id=e.organizer
    LEFT JOIN seats s ON s.eid=e.id
    WHERE NOT e.cancelled OR e.organizer=$1 OR s.mine>0
    ORDER BY e.starts,e.id`;

export const eventsRouter = Router();
eventsRouter.use((_req, res, next) => {
  if (!res.locals.uid) {
    res.sendStatus(401);
    return;
  }
  next();
});
eventsRouter.get("/", async (_req, res) => {
  res.json((await db.query(query, [res.locals.uid])).rows);
});
eventsRouter.post(
  "/",
  rateLimit({
    windowMs: 60000,
    limit: 30,
    keyGenerator: (_req, res) => String(res.locals.uid),
  }),
  async (req, res) => {
    const uid: number = res.locals.uid;
    const parsed = command.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).send("Check the event details and try again.");
      return;
    }
    const c = parsed.data;
    const result = await db.transaction(async (tx) => {
      if (c.op === "create") {
        const start = Date.parse(c.when);
        if (
          !Number.isFinite(start) ||
          start <= Date.now() ||
          start > Date.now() + 366 * 86400000
        )
          return {
            status: 400,
            message: "Choose a future time within the next year.",
          };
        await tx.query(
          "INSERT INTO cc_events(organizer,title,topic,venue,description,starts,minutes,capacity) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
          [
            uid,
            c.title,
            c.topic,
            c.venue,
            c.description,
            c.when,
            c.minutes,
            c.capacity,
          ],
        );
      } else {
        const {
          rows: [event],
        } = await tx.query<{ organizer: number; cancelled: boolean }>(
          "SELECT organizer,cancelled FROM cc_events WHERE id=$1 AND starts>now() FOR UPDATE",
          [c.id],
        );
        if (!event || event.cancelled)
          return {
            status: 409,
            message: "This event is no longer open. Refresh your events.",
          };
        if (c.op === "cancel") {
          if (event.organizer !== uid)
            return { status: 403, message: "Only the host can cancel." };
          await tx.query("UPDATE cc_events SET cancelled=true WHERE id=$1", [
            c.id,
          ]);
        } else if (c.op === "join") {
          if (event.organizer === uid)
            return {
              status: 409,
              message: "You’re already hosting this event.",
            };
          await tx.query(
            "INSERT INTO cc_bookings(eid,uid) VALUES($1,$2) ON CONFLICT(eid,uid) DO NOTHING",
            [c.id, uid],
          );
        } else {
          await tx.query("DELETE FROM cc_bookings WHERE eid=$1 AND uid=$2", [
            c.id,
            uid,
          ]);
        }
      }
      return { status: 200, items: (await tx.query(query, [uid])).rows };
    });
    if ("items" in result) res.json(result.items);
    else res.status(result.status).send(result.message);
  },
);
