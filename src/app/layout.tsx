import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Forex Weaver", template: "%s · Forex Weaver" },
  description: "Automated Smart Money Concepts trading for your own Deriv MT5 account.",
  applicationName: "Forex Weaver",
  appleWebApp: { capable: true, title: "Forex Weaver", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b1b3a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
