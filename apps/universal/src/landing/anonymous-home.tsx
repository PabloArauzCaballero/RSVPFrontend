import { useEffect, useState, type ReactNode } from "react";
import { Redirect, type Href } from "expo-router";
import { Checking } from "../auth/route-guard";
import { AUTH_ROUTES } from "../auth/routes";
import { hasSeenWelcome } from "../welcome/welcome-state";

/**
 * `/` without a session on iOS and Android: an installed app opens at sign-in (decision of 2026-11-21), except the very first
 * time, when it opens the welcome (M5). The web build resolves `anonymous-home.web.tsx` instead, which shows the public home.
 * Neither file imports the other. The flag is read once per launch (it was already asked for while the splash was up).
 */
export function AnonymousHome(): ReactNode {
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    void hasSeenWelcome().then((value) => { if (alive) setSeen(value); });
    return () => { alive = false; };
  }, []);
  if (seen === null) return <Checking />;
  return <Redirect href={(seen ? AUTH_ROUTES.login : AUTH_ROUTES.welcome) as Href} />;
}
