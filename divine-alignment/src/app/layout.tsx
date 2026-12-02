import type { Metadata, Viewport } from "next";
// Fonts are bundled with the app (no requests to Google at runtime).
import "@fontsource/jost/400.css";
import "@fontsource/jost/500.css";
import "@fontsource/cormorant-garamond/400.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/400-italic.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Divine Alignment", template: "%s | Divine Alignment" },
  description: "A private personal operating system.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#F5F0E8", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
