import type { Metadata } from "next";
import { fontVariables } from "@/lib/fonts";
import "./globals.css";
import { Providers } from "./providers";

// Typography: Figtree for all text, Noto Sans Bengali for Assamese/Bengali script, and
// Geist only for the GHOR wordmark. All self-hosted; see lib/fonts.ts.

// GHOR is a rental discovery marketplace and this app is its public website: the
// homepage is the marketplace itself (app/(product)/(home)). These are the site-wide
// defaults; pages override the title where they have their own (listing, owner, ...).
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://ghor.co.in";
const TITLE = "GHOR — Find Rooms & Flats for Rent in Guwahati";
const DESCRIPTION =
  "Discover rooms, flats and rental homes across Guwahati. Explore properties and connect directly with property owners on GHOR.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: "GHOR",
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "/",
    siteName: "GHOR",
    locale: "en_IN",
    type: "website"
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
