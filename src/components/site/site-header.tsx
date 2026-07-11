"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import { Button } from "@/components/ui/button";
import { FileCheck2 } from "lucide-react";

const STEPS = [
  { path: "/upload", num: "01", label: "Upload" },
  { path: "/analysis", num: "02", label: "Recruiter Review" },
  { path: "/editor", num: "03", label: "Editor" },
] as const;

function Wordmark({ onDark = false }: { onDark?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2">
      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <FileCheck2 className="h-4 w-4" />
      </span>
      <span
        className={`text-[15px] font-semibold tracking-tight ${onDark ? "text-white" : "text-foreground"}`}
      >
        Resume Copilot
      </span>
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const hasResult = useAppStore((s) => s.result !== null);
  const onLanding = pathname === "/";

  if (onLanding) {
    return (
      <header className="absolute inset-x-0 top-0 z-40">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Wordmark onDark />
          <nav className="flex items-center gap-1 sm:gap-4">
            <a
              href="#features"
              className="hidden px-2 text-sm text-slate-300 transition-colors hover:text-white sm:block"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="hidden px-2 text-sm text-slate-300 transition-colors hover:text-white sm:block"
            >
              How it works
            </a>
            <Button asChild size="sm" className="ml-2">
              <Link href="/upload">Get started</Link>
            </Button>
          </nav>
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Wordmark />
        <nav aria-label="Progress" className="flex items-center">
          {STEPS.map((step, i) => {
            const active = pathname.startsWith(step.path);
            const enabled = step.path === "/upload" || hasResult;
            const inner = (
              <span
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors sm:px-3 sm:text-[13px] ${
                  active
                    ? "bg-accent text-accent-foreground"
                    : enabled
                      ? "text-muted-foreground hover:text-foreground"
                      : "text-muted-foreground/40"
                }`}
              >
                <span className="font-mono text-[10px] sm:text-[11px]">{step.num}</span>
                {step.label}
              </span>
            );
            return (
              <span key={step.path} className="flex items-center">
                {i > 0 && (
                  <span className="mx-0.5 h-px w-3 bg-border sm:mx-1 sm:w-5" aria-hidden />
                )}
                {enabled ? (
                  <Link href={step.path} aria-current={active ? "step" : undefined}>
                    {inner}
                  </Link>
                ) : (
                  inner
                )}
              </span>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
