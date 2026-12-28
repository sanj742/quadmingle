"use client";
import { useEffect, useRef } from "react";
import { useLanguage } from "./languages";
import { mountEvents } from "./events-ui";

export default function Events() {
  const lang = useLanguage();
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const abort = new AbortController();
    const dispose = mountEvents(host.current!, async (op, data) => {
      const options: RequestInit =
        op === "list"
          ? {}
          : {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ op, ...data }),
            };
      const response = await fetch("/api/events", {
        ...options,
        cache: "no-store",
        signal: abort.signal,
      });
      if (response.status === 401)
        throw new Error("Sign in again to see your plans.");
      if (!response.ok)
        throw new Error(
          response.status >= 500
            ? "Could not reach QuadMingle. Try again."
            : await response.text(),
        );
      return response.json();
    });
    return () => {
      dispose();
      abort.abort();
    };
  }, [lang]);
  return <div id="cc-events" ref={host} />;
}
