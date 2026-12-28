// Android WebView doesn't implement the browser download UI for Blob URLs.
// Use its native "Save as" dialog, only for exports initiated by the user.
export function enablePhoneDownloads() {
  if (!navigator.userAgent.includes("QuadMingleAndroid/")) return;
  async function save(link: HTMLAnchorElement) {
    try {
      const source = new URL(link.href);
      if (source.origin !== location.origin) throw Error();
      const response = await fetch(source.href);
      if (!response.ok) throw Error();
      const blob = await response.blob();
      if (blob.size > 12000000) throw Error();
      const ext = link.download.endsWith(".ics")
        ? "ics"
        : source.pathname === "/api/export"
          ? "json"
          : "pdf";
      const reader = new FileReader();
      reader.onload = () =>
        window.prompt(
          "QuadMingle.save." + ext,
          String(reader.result).split(",")[1],
        );
      reader.onerror = () => alert("Cannot read this file.");
      reader.readAsDataURL(blob);
    } catch {
      alert("Cannot save this file. Check its size and your connection.");
    }
  }
  function handle(e: MouseEvent) {
    const link =
      e.target instanceof Element ? e.target.closest("a[download]") : null;
    if (link instanceof HTMLAnchorElement) {
      e.preventDefault();
      void save(link);
    }
  }
  document.addEventListener("click", handle, true);
  return () => document.removeEventListener("click", handle, true);
}
