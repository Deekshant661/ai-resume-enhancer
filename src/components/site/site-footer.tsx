import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-foreground/80">
      <div className="mx-auto grid w-full max-w-6xl gap-3 px-4 py-6 text-sm text-muted-foreground sm:grid-cols-[1fr_auto] sm:px-6">
        <p>
          Resume Copilot. Your resume is read in your browser and processed in
          memory; nothing is stored on our servers.
        </p>
        <Link
          href="https://github.com/Deekshant661/ai-resume-enhancer"
          target="_blank"
          rel="noreferrer"
          className="underline decoration-foreground/40 underline-offset-4 hover:decoration-mark hover:text-foreground"
        >
          Source on GitHub
        </Link>
      </div>
    </footer>
  );
}
