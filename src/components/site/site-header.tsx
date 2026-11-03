"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import { ThemeToggle } from "@/components/site/theme-toggle";

const STEPS = [
  { path: "/upload", label: "Upload" },
  { path: "/analysis", label: "Review" },
  { path: "/editor", label: "Editor" },
] as const;

function Wordmark() {
  return (
    <Link
      href="/"
      aria-label="Resume Copilot home"
      className="flex shrink-0 items-center gap-2.5"
    >
      <span className="h-3 w-3 bg-mark" aria-hidden />
      <span className="text-[15px] font-semibold tracking-tight">
        Resume Copilot
      </span>
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const hasResult = useAppStore((s) => s.result !== null);
  const onLanding = pathname === "/";

  return (
    <header className="sticky top-0 z-40 border-b border-foreground/80 bg-background">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Wordmark />
        <nav aria-label={onLanding ? "Site" : "Progress"} className="flex min-w-0 items-center gap-0 sm:gap-5">
          {onLanding ? (
            <>
              <a href="#proof" className="hidden text-sm hover:underline sm:block">
                What it checks
              </a>
              <a href="#limits" className="hidden text-sm hover:underline sm:block">
                Limits
              </a>
              <Link
                href="/upload"
                className="inline-flex h-10 items-center bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/85 sm:h-9"
              >
                Check my resume
              </Link>
            </>
          ) : (
            STEPS.map((step) => {
              const active = pathname.startsWith(step.path);
              const enabled = step.path === "/upload" || hasResult;
              const cls = `inline-flex h-10 items-center border-b-2 px-1.5 text-[13px] sm:px-1 sm:text-sm ${
                active
                  ? "border-mark font-medium"
                  : enabled
                    ? "border-transparent text-muted-foreground hover:text-foreground"
                    : "border-transparent text-muted-foreground/50"
              }`;
              return enabled ? (
                <Link
                  key={step.path}
                  href={step.path}
                  aria-current={active ? "step" : undefined}
                  className={cls}
                >
                  {step.label}
                </Link>
              ) : (
                <span key={step.path} className={cls} aria-disabled="true">
                  {step.label}
                </span>
              );
            })
          )}
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
