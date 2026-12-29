"use client";
import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { tr } from "./languages";

let audio: AudioContext | undefined;
let muted = false;
function prepare() {
  if (muted) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume().catch(() => {});
  } catch {
    /* The visual confirmation also works without audio. */
  }
}
// Three short, overlapping noise transients with a soft room tail.
function clapSound() {
  const ctx = audio;
  if (muted || !ctx || ctx.state !== "running") return;
  const sound = ctx.createBuffer(
    1,
    Math.ceil(ctx.sampleRate * 0.25),
    ctx.sampleRate,
  );
  const data = sound.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const t = i / ctx.sampleRate;
    let volume = 0;
    for (const start of [0, 0.009, 0.021]) {
      const dt = t - start;
      if (dt >= 0) volume += Math.min(1, dt * 2500) * Math.exp(-dt * 135);
    }
    data[i] =
      (Math.random() * 2 - 1) * (0.33 * volume + 0.07 * Math.exp(-t * 19));
  }
  const source = ctx.createBufferSource(),
    band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 1350;
  band.Q.value = 0.65;
  source.buffer = sound;
  source.connect(band).connect(ctx.destination);
  source.onended = () => {
    source.disconnect();
    band.disconnect();
  };
  source.start();
}
export function celebrate() {
  window.dispatchEvent(new Event("quad:clap"));
  try {
    clapSound();
  } catch {
    /* Feedback never changes the result of an upload. */
  }
}
export function Feedback() {
  useEffect(() => {
    try {
      muted = localStorage.getItem("qm.muted") === "1";
    } catch {}
    const icon = document.createElement("div");
    icon.className = "clapMark";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "👏";
    let timer: number;
    const show = () => {
      clearTimeout(timer);
      icon.remove();
      if (typeof icon.showPopover === "function") {
        icon.setAttribute("popover", "manual");
        document.body.append(icon);
        try {
          icon.showPopover();
        } catch {
          icon.removeAttribute("popover");
        }
      } else
        (document.querySelector("dialog[open]") || document.body).append(icon);
      timer = window.setTimeout(() => icon.remove(), 2000);
    };
    window.addEventListener("quad:clap", show);
    document.addEventListener("submit", prepare, true);
    return () => {
      clearTimeout(timer);
      icon.remove();
      window.removeEventListener("quad:clap", show);
      document.removeEventListener("submit", prepare, true);
    };
  }, []);
  return null;
}
export function SoundControl() {
  const [off, setOff] = useState(muted);
  return (
    <button
      className="soundSwitch"
      aria-pressed={!off}
      onClick={() => {
        muted = !off;
        setOff(muted);
        try {
          localStorage.setItem("qm.muted", muted ? "1" : "0");
        } catch {}
        if (!muted) prepare();
      }}
    >
      {off ? <VolumeX /> : <Volume2 />}
      {tr("Clap sound")}
      <strong>{tr(off ? "Off" : "On")}</strong>
    </button>
  );
}
export function Credits() {
  return (
    <section className="credits" aria-label="Developer">
      <div>
        <b>Developer</b> · Founder Sanjeet Kumar
      </div>
      <div>
        Reviews &amp; contact{" "}
        <a href="mailto:quadmingle@gmail.com">quadmingle@gmail.com</a>
      </div>
      <div>© {new Date().getFullYear()} QuadMingle. All rights reserved.</div>
    </section>
  );
}
