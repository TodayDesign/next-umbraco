"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

// Fires an Umbraco Engage pageview to our /api/engage/track Route Handler on the
// initial load and on every client-side navigation. Rendered once in the root
// layout; renders nothing itself.
//
// Tracking is server-side from the Route Handler (better UA/IP + httpOnly cookie);
// this component just tells the server which page was viewed. It keys off the
// pathname, so navigations that only change the query string are not re-tracked —
// fine for a scaffold. `window.location.href` (sent to the server) still carries
// the full URL including any query on each fire.
export function EngageTracker() {
  const pathname = usePathname();
  const lastTracked = useRef<string | null>(null);

  useEffect(() => {
    if (lastTracked.current === pathname) {
      return;
    }
    lastTracked.current = pathname;

    fetch("/api/engage/track", {
      body: JSON.stringify({
        referrerUrl: document.referrer,
        url: window.location.href,
      }),
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      method: "POST",
    }).catch(() => {
      // Best-effort: tracking failures must not affect the page.
    });
  }, [pathname]);

  return null;
}
