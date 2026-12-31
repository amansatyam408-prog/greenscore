import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { connection } from "next/server";
import type { ReactNode } from "react";
import "./globals.css";

const anek = localFont({
  src: "../../node_modules/@fontsource-variable/anek-latin/files/anek-latin-latin-standard-normal.woff2",
  variable: "--font-anek",
  weight: "100 800",
  declarations: [{ prop: "font-stretch", value: "75% 125%" }],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "GreenScore", template: "%s | GreenScore" },
  description: "Log cleanups, tree planting and other civic work, get it reviewed and earn points.",
};

export const viewport: Viewport = { themeColor: "#083d2a" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Each request has its own script nonce, so no page can be built ahead of time.
  await connection();

  return (
    <html lang="en-IN" className={anek.variable}>
      <body>{children}</body>
    </html>
  );
}
