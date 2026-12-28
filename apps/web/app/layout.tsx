import "@fontsource-variable/plus-jakarta-sans";
import "./style.css";
import "./events.css";
import "leaflet/dist/leaflet.css";
import "./hub.css";
import "./quad.css";
export const metadata = {
  title: "QuadMingle • Your Campus. Your Circle.",
  applicationName: "QuadMingle",
  description:
    "Discover communities, meet students and connect beyond classrooms.",
  icons: { icon: "/logo.svg" },
  manifest: "/manifest.webmanifest",
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
