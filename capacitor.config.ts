import type { CapacitorConfig } from "@capacitor/cli";
const url = process.env.CAMPUS_URL;
if (
  url &&
  (!url.startsWith("https://") ||
    new URL(url).origin !== url.replace(/\/$/, ""))
)
  throw Error(
    "Set CAMPUS_URL to your HTTPS origin, with no path or credentials.",
  );
const config: CapacitorConfig = {
  appId: "app.quadmingle.student",
  appName: "QuadMingle",
  webDir: "mobile/www",
  ...(url ? { server: { url, cleartext: false } } : {}),
  ios: { contentInset: "automatic" },
};
export default config;
