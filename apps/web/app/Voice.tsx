"use client";
import { tr } from "./languages";
import { useRef, useState, useEffect } from "react";
import { io, type Socket } from "socket.io-client";
import { Headphones, Mic, MicOff, PhoneOff } from "lucide-react";
import type { Member } from "./types";
type Peer = { uid: number; id: string };
export function Voice({ item, people }: { item: number; people: Member[] }) {
  if (typeof document !== "undefined" && document.getElementById("device"))
    return (
      <p>
        Voice calls need a live campus connection. Text chat in this demo stays
        on this phone.
      </p>
    );
  return <ConnectedVoice item={item} people={people} />;
}
function ConnectedVoice({ item, people }: { item: number; people: Member[] }) {
  const [joined, set] = useState(false),
    [busy, wait] = useState(false),
    [muted, mute] = useState(false),
    [others, list] = useState<Peer[]>([]),
    [error, err] = useState("");
  const socket = useRef<Socket | null>(null),
    stream = useRef<MediaStream | null>(null),
    context = useRef<AudioContext | null>(null),
    processor = useRef<AudioWorkletNode | null>(null);
  function leave() {
    socket.current?.removeAllListeners();
    socket.current?.disconnect();
    socket.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    processor.current?.port.close();
    processor.current?.disconnect();
    processor.current = null;
    if (context.current?.state !== "closed") void context.current?.close();
    context.current = null;
    list([]);
    set(false);
    wait(false);
    mute(false);
  }
  useEffect(() => () => leave(), [item]);
  async function join() {
    if (
      !confirm(
        tr(
          "Join with your microphone? Audio passes through the campus server to participants. The app does not record it.",
        ),
      )
    )
      return;
    wait(true);
    err("");
    try {
      const ctx = new AudioContext();
      context.current = ctx;
      await ctx.resume();
      await ctx.audioWorklet.addModule("/voice-processor.js");
      if (context.current !== ctx) return;
      const mic = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      if (context.current !== ctx) {
        mic.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = mic;
      const input = ctx.createMediaStreamSource(mic);
      const encoder = new AudioWorkletNode(ctx, "campus-microphone");
      processor.current = encoder;
      const silent = ctx.createGain();
      silent.gain.value = 0;
      input.connect(encoder).connect(silent).connect(ctx.destination);
      const limiter = ctx.createDynamicsCompressor();
      limiter.connect(ctx.destination);
      const peers = new Map<string, Peer>(),
        playTimes = new Map<string, number>();
      const s = io({
        transports: ["websocket"],
        reconnection: false,
        timeout: 10000,
        forceNew: true,
      });
      socket.current = s;
      function fail() {
        leave();
        err(tr("Voice is unavailable or full. You can still use room chat."));
      }
      encoder.port.onmessage = ({ data }: { data: ArrayBuffer }) => {
        if (peers.size && s.connected && mic.getAudioTracks()[0]?.enabled)
          s.volatile.emit("frame", data);
      };
      function register(p: Peer) {
        peers.set(p.id, p);
        list(Array.from(peers.values()));
      }
      s.on("connect", () => s.emit("join", item))
        .on("connect_error", fail)
        .on("disconnect", fail);
      s.on("people", (p: Peer[]) => {
        set(true);
        wait(false);
        p.forEach(register);
      });
      s.on("arrive", register);
      s.on("depart", (id: string) => {
        peers.delete(id);
        playTimes.delete(id);
        list(Array.from(peers.values()));
      });
      s.on("frame", (id: string, data: ArrayBuffer) => {
        if (
          !peers.has(id) ||
          !(data instanceof ArrayBuffer) ||
          data.byteLength !== 2048 ||
          ctx.state !== "running"
        )
          return;
        const pcm = new Int16Array(data),
          buffer = ctx.createBuffer(1, pcm.length, 16000),
          out = buffer.getChannelData(0);
        for (let i = 0; i < pcm.length; i++) out[i] = pcm[i] / 32768;
        const node = ctx.createBufferSource();
        node.buffer = buffer;
        node.connect(limiter);
        const next = playTimes.get(id) || 0;
        if (next > ctx.currentTime + 0.4) return;
        const start = next < ctx.currentTime ? ctx.currentTime + 0.11 : next;
        node.start(start);
        playTimes.set(id, start + buffer.duration);
        node.onended = () => node.disconnect();
      });
    } catch {
      leave();
      err(tr("Allow microphone access on HTTPS to use voice."));
    }
  }
  return (
    <section className="voice">
      <div className="row">
        {joined ? (
          <>
            <button
              className="outline"
              onClick={() => {
                stream.current
                  ?.getAudioTracks()
                  .forEach((t) => (t.enabled = muted));
                mute(!muted);
              }}
            >
              {muted ? <MicOff /> : <Mic />}
              {muted ? tr("Unmute") : tr("Mute")}
            </button>
            <button className="outline" onClick={leave}>
              <PhoneOff />
              {tr("Leave voice")}
            </button>
          </>
        ) : (
          <button className="primary" disabled={busy} onClick={join}>
            <Headphones />
            {busy ? "Connecting…" : tr("Join voice")}
          </button>
        )}
      </div>
      <small>
        {joined
          ? [
              tr("You"),
              ...others.map(
                (p) => people.find((m) => m.id === p.uid)?.name || "Member",
              ),
            ].join(" · ")
          : tr("Up to six speakers · Microphone off")}
      </small>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
