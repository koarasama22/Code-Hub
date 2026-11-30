import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ZENO AI — Personal AI Workspace",
  description: "A free, browser-based AI workspace with Chat, Agent, and Model Lab."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ja"><body>{children}</body></html>;
}
