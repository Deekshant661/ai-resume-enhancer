"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

// Route-level error boundary. Shows a recoverable message; never renders the
// error text (it can contain resume content from a failed render).
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Digest only: correlates with server logs without leaking content.
    console.error("route error", error.digest ?? "no-digest");
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">
        Something went wrong
      </h1>
      <p className="text-muted-foreground">
        That page hit an unexpected error. Your resume data is still in this
        tab, so you can retry or go back.
      </p>
      <div className="flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline">
          <Link href="/upload">Back to upload</Link>
        </Button>
      </div>
    </main>
  );
}
