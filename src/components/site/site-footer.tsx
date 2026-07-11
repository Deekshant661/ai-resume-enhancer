import Link from "next/link";
import { FileCheck2, ShieldCheck } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="border-t bg-background">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:px-6">
        <div className="flex items-center gap-2">
          <FileCheck2 className="h-4 w-4" />
          <span>Resume Copilot</span>
        </div>
        <p className="flex items-center gap-1.5 text-center text-xs sm:text-sm">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          Your resume is processed in memory and never stored.
        </p>
        <Link
          href="https://github.com/Deekshant661/ai-resume-enhancer"
          target="_blank"
          rel="noreferrer"
          className="text-xs transition-colors hover:text-foreground sm:text-sm"
        >
          GitHub
        </Link>
      </div>
    </footer>
  );
}
