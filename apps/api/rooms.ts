import { Server } from "socket.io";
import type { Server as HTTP } from "http";
import { z } from "zod";
import { allowedChat, blocked } from "./hub";
import { sessionCampus, getToken, allowedEmail, requireCode } from "./security";
import { q, scope } from "../../packages/database";
export function startRooms(http: HTTP, initialized: (id: string) => boolean) {
  const io = new Server(http, {
    serveClient: false,
    maxHttpBufferSize: 48000,
    transports: ["websocket"],
    allowRequest: (req, done) => {
      const o = req.headers.origin;
      done(
        null,
        initialized(sessionCampus(req.headers.cookie).id) &&
          !!o &&
          URL.canParse(o) &&
          (new URL(o).host === req.headers.host ||
            o === "https://" + process.env.CODEX_PREVIEW_HOST),
      );
    },
  });
  io.on("connection", (socket) => {
    const college = sessionCampus(socket.request.headers.cookie);
    const token = getToken(socket.request.headers.cookie);
    let room = "",
      item = 0,
      uid = 0,
      requests = 0;
    const peer = () => ({ id: socket.id, uid });
    async function session() {
      const [user] = await q<{ uid: number; email: string; verified: boolean }>(
        "select uid,email,verified from sessions join users on users.id=uid where token=$1 and expires>now() and not suspended",
        token,
      );
      return user &&
        (!requireCode || (user.verified && allowedEmail(user.email)))
        ? user.uid
        : 0;
    }
    const timer = setInterval(
      () =>
        scope.run(college, async () => {
          requests = 0;
          try {
            if (
              !room ||
              !uid ||
              (await session()) !== uid ||
              !(await allowedChat(uid, item, true))
            )
              return void socket.disconnect(true);
            const other = await io.in(room).fetchSockets();
            for (const p of other)
              if (p.data.uid !== uid && (await blocked(uid, p.data.uid)))
                return void socket.disconnect(true);
          } catch {
            socket.disconnect(true);
          }
        }),
      15000,
    );
    socket.once("join", (raw) =>
      scope.run(college, async () => {
        try {
          const parsed = z.number().int().positive().safeParse(raw);
          if (!parsed.success) throw Error();
          item = parsed.data;
          uid = await session();
          if (!uid || !(await allowedChat(uid, item, true))) throw Error();
          const key = college.id + ":room-" + item;
          const peers = await io.in(key).fetchSockets();
          for (const p of peers)
            if (p.data.uid === uid || (await blocked(uid, p.data.uid)))
              throw Error();
          if ((io.sockets.adapter.rooms.get(key)?.size || 0) >= 6)
            throw Error();
          const list = (await io.in(key).fetchSockets()).map((p) => ({
            id: p.id,
            uid: p.data.uid,
          }));
          if (list.length >= 6 || list.some((p) => p.uid === uid))
            throw Error();
          room = key;
          socket.data.uid = uid;
          await socket.join(key);
          socket.emit("people", list);
          socket.to(key).emit("arrive", peer());
        } catch {
          socket.disconnect(true);
        }
      }),
    );
    let nextFrame = 0;
    socket.on("frame", (pcm: unknown) => {
      if (
        !room ||
        !Buffer.isBuffer(pcm) ||
        pcm.length !== 2048 ||
        ++requests > 340
      )
        return;
      const now = Date.now();
      if (nextFrame > now + 350) return;
      nextFrame = Math.max(now, nextFrame) + 57;
      socket.to(room).volatile.emit("frame", socket.id, pcm);
    });
    socket.on("disconnect", () => {
      clearInterval(timer);
      if (room) io.to(room).emit("depart", socket.id);
    });
  });
}
