"use client";
import { useState, useEffect, type ImgHTMLAttributes } from "react";
export function CampusImage({
  src,
  ...props
}: ImgHTMLAttributes<HTMLImageElement> & { src: string }) {
  const [local, set] = useState("");
  const offline =
    typeof document !== "undefined" &&
    document.getElementById("device") !== null;
  useEffect(() => {
    if (!offline) return;
    let url = "",
      stopped = false;
    fetch(src)
      .then((r) => (r.ok ? r.blob() : null))
      .then((blob) => {
        if (!blob || stopped) return;
        url = URL.createObjectURL(blob);
        set(url);
      })
      .catch(() => {});
    return () => {
      stopped = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [src, offline]);
  return (
    <img
      loading="lazy"
      decoding="async"
      {...props}
      src={offline ? local || undefined : src}
    />
  );
}
