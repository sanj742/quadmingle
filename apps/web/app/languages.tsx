"use client";
import { useSyncExternalStore, useEffect } from "react";
import { Languages } from "lucide-react";
import { dictionary } from "./dictionary";
type Locale = "en" | "hi" | "hi-Latn";
let current: Locale = "en";
const watchers = new Set<() => void>();
const subscribe = (f: () => void) => {
  watchers.add(f);
  return () => {
    watchers.delete(f);
  };
};
function choose(lang: string | null) {
  if (lang !== "en" && lang !== "hi" && lang !== "hi-Latn") return;
  document.documentElement.lang = lang;
  if (current === lang) return;
  current = lang;
  watchers.forEach((f) => f());
}
export function useLanguage() {
  const lang = useSyncExternalStore<Locale>(
    subscribe,
    () => current,
    () => "en",
  );
  useEffect(() => {
    try {
      choose(localStorage.getItem("campus.language"));
    } catch {}
  }, []);
  return lang;
}
export function tr(key: string) {
  const pair = Object.prototype.hasOwnProperty.call(dictionary, key)
    ? dictionary[key]
    : undefined;
  return current === "en" || !pair ? key : pair[current === "hi" ? 0 : 1];
}
export function LanguagePicker({ full = false }: { full?: boolean }) {
  const lang = useLanguage();
  return (
    <label
      className={"langPicker" + (full ? " full" : "")}
      title={tr("Choose language")}
    >
      <Languages aria-hidden />
      {!full && <b>{lang === "hi" ? "हिं" : lang === "en" ? "EN" : "HG"}</b>}
      <select
        aria-label={tr("Language")}
        value={lang}
        onChange={(e) => {
          choose(e.target.value);
          try {
            localStorage.setItem("campus.language", e.target.value);
          } catch {}
        }}
      >
        <option value="en" lang="en">
          English
        </option>
        <option value="hi" lang="hi">
          हिन्दी
        </option>
        <option value="hi-Latn" lang="hi-Latn">
          Hinglish
        </option>
      </select>
    </label>
  );
}
