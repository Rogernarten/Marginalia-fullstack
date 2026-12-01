"use client";

import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Landing } from "./landing";
import { WelcomeBack } from "./welcome-back";
import { hasHistory, useSaved } from "@/lib/storage";

type Mode = "first" | "returning";

/**
 * Decides once, on load, whether this is a first visit: the landing page, or Welcome back. It
 * doesn't change afterwards, so the page isn't swapped out from under the reader.
 */
export function HomeGate() {
  const saved = useSaved();
  const [mode, setMode] = useState<Mode | null>(null);
  if (saved && mode === null) setMode(hasHistory(saved) ? "returning" : "first");

  return (
    <div className="mx-auto max-w-[62rem] px-5 py-8 lg:py-12">
      {mode === null ? (
        <div className="max-w-[38rem]">
          <Skeleton lines={2} className="mb-10" />
          <Skeleton lines={6} />
        </div>
      ) : mode === "returning" && saved ? (
        <WelcomeBack saved={saved} />
      ) : (
        <Landing />
      )}
    </div>
  );
}
