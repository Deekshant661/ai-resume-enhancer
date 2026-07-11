"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppStore } from "@/store/app-store";

/**
 * Guards /analysis and /editor: waits for the sessionStorage rehydrate, then
 * redirects to /upload if there's no optimization result to show.
 */
export function RequireResult({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const hasResult = useAppStore((s) => s.result !== null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (useAppStore.persist.hasHydrated()) {
      setHydrated(true);
      return;
    }
    const unsub = useAppStore.persist.onFinishHydration(() => setHydrated(true));
    return unsub;
  }, []);

  useEffect(() => {
    if (hydrated && !hasResult) router.replace("/upload");
  }, [hydrated, hasResult, router]);

  if (!hydrated || !hasResult) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-10 sm:px-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  return <>{children}</>;
}
