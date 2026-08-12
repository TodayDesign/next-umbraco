import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "@repo/ui/globals.css";
import { Suspense } from "react";
import { AccountNav, AccountNavSkeleton } from "./components/account-nav";
import { EngageTracker } from "./components/engage-tracker";
import {
  SiteFooterNavigation,
  SiteFooterNavigationSkeleton,
  SiteNavigation,
  SiteNavigationSkeleton,
} from "./components/site-navigation";
import { PreviewBanner } from "./preview-banner";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  description: "Membership resources and CPD guidance for ABCDE members.",
  title: {
    default: "ABCDE",
    template: "%s — ABCDE",
  },
};

// Rendered into the footer. Hoisted to module scope on purpose: reading the clock while the shell
// is being prerendered would make time-dependent output part of a cached response.
const COPYRIGHT_YEAR = new Date().getFullYear();

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Nothing is awaited here on purpose. Every read this layout needs — Draft Mode, the menu, the
  // member record — is a request API, and awaiting any of them at this level makes every route in
  // the app dynamic, `/_not-found` included. Each one sits behind its own boundary instead, so the
  // shell and `children` still prerender.
  return (
    <html
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      lang="en"
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        {/* Reads Draft Mode, so it needs its own boundary or it would block the shell. */}
        <Suspense fallback={null}>
          <PreviewBanner />
        </Suspense>
        {/* The menu is audience-dependent, so it reads the session and cannot be part of the
            static shell — see components/site-navigation.tsx. */}
        <Suspense fallback={<SiteNavigationSkeleton />}>
          <SiteNavigation
            accountSlot={
              <Suspense fallback={<AccountNavSkeleton />}>
                <AccountNav />
              </Suspense>
            }
          />
        </Suspense>
        {/* The app's single <main> — routes render sections inside it. */}
        <main className="flex-1">{children}</main>
        <Suspense fallback={<SiteFooterNavigationSkeleton />}>
          <SiteFooterNavigation year={COPYRIGHT_YEAR} />
        </Suspense>
        {/* Headless Umbraco Engage pageview tracking (visitor-id via Route Handler). */}
        <EngageTracker />
      </body>
    </html>
  );
}
